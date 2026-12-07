(() => {
  'use strict';

  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const worksheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const documentRelNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageRelNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const encoder = new TextEncoder();
  const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    return value;
  });

  function crc32(bytes) {
    let value = 0xffffffff;
    for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 0xff];
    return (value ^ 0xffffffff) >>> 0;
  }

  function zip(entries) {
    const localParts = [];
    const directoryParts = [];
    let localSize = 0;
    let directorySize = 0;
    // XLSX packages are ZIP archives. Store method keeps the data entirely in-browser.
    for (const [path, xml] of Object.entries(entries)) {
      const name = encoder.encode(path);
      const data = encoder.encode(xmlHeader + xml);
      const crc = crc32(data);
      const local = new Uint8Array(30);
      const localFields = new DataView(local.buffer);
      localFields.setUint32(0, 0x04034b50, true);
      localFields.setUint16(4, 20, true);
      localFields.setUint16(12, 33, true); // DOS date for 1980-01-01.
      localFields.setUint32(14, crc, true);
      localFields.setUint32(18, data.length, true);
      localFields.setUint32(22, data.length, true);
      localFields.setUint16(26, name.length, true);
      localParts.push(local, name, data);

      const directory = new Uint8Array(46);
      const directoryFields = new DataView(directory.buffer);
      directoryFields.setUint32(0, 0x02014b50, true);
      directoryFields.setUint16(4, 20, true);
      directoryFields.setUint16(6, 20, true);
      directoryFields.setUint16(14, 33, true);
      directoryFields.setUint32(16, crc, true);
      directoryFields.setUint32(20, data.length, true);
      directoryFields.setUint32(24, data.length, true);
      directoryFields.setUint16(28, name.length, true);
      directoryFields.setUint32(42, localSize, true);
      directoryParts.push(directory, name);
      localSize += local.length + name.length + data.length;
      directorySize += directory.length + name.length;
    }
    const footer = new Uint8Array(22);
    const footerFields = new DataView(footer.buffer);
    footerFields.setUint32(0, 0x06054b50, true);
    footerFields.setUint16(8, directoryParts.length / 2, true);
    footerFields.setUint16(10, directoryParts.length / 2, true);
    footerFields.setUint32(12, directorySize, true);
    footerFields.setUint32(16, localSize, true);

    const result = new Uint8Array(localSize + directorySize + footer.length);
    let offset = 0;
    for (const part of [...localParts, ...directoryParts, footer]) {
      result.set(part, offset);
      offset += part.length;
    }
    return result;
  }

  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  function escapeText(value) {
    return String(value)
      .replace(/_x[\da-f]{4}_/gi, token => '_x005F_' + token.slice(1))
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,
        character => `_x${character.charCodeAt(0).toString(16).padStart(4, '0')}_`)
      .replace(/[&<>"']/g, character => entities[character])
      .replace(/\r/g, '&#13;');
  }

  function cell(value, column, row, style) {
    const address = String.fromCharCode(65 + column) + row;
    if (value == null || value === '') return `<c r="${address}" s="${style}"/>`;
    if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${address}" s="${style}"><v>${value}</v></c>`;
    // Every string is an inline string, including values beginning with a formula character.
    return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeText(value)}</t></is></c>`;
  }

  function height(values, widths) {
    const lineCount = (value, width) => String(value ?? '').split('\n').reduce(
      (sum, line) => sum + Math.max(1, Math.ceil(line.length / width)), 0
    );
    return Math.min(400, 6 + 15 * Math.max(1, ...values.map((value, index) => lineCount(value, widths[index]))));
  }

  function worksheet(title, summary, blocks, columnWidths) {
    const rows = [];
    const merges = [];
    const lastColumn = String.fromCharCode(64 + columnWidths.length);
    const totalWidth = columnWidths.reduce((sum, width) => sum + width, 0);
    function row(values, styles, wide, rowHeight) {
      const number = rows.length + 1;
      const widths = wide ? [columnWidths[0], totalWidth - columnWidths[0]] : columnWidths;
      if (wide) merges.push(`B${number}:${lastColumn}${number}`);
      const cells = values.map((value, index) => cell(value, index, number, styles[index] ?? 0)).join('');
      rows.push(`<row r="${number}" ht="${rowHeight ?? height(values, widths)}" customHeight="1">${cells}</row>`);
    }
    merges.push(`A1:${lastColumn}1`);
    row([title], [2], false, height([title], [totalWidth]) + 8);
    if (summary) {
      row(['Families', 'Adults', 'Teens', 'Kids'], [1, 1, 1, 1]);
      row([summary.families, summary.adults, summary.teens, summary.kids], [3, 3, 3, 3]);
      const ageCounts = counts => Object.entries(counts ?? {}).map(([age, count]) => `${age}: ${count}`).join('\n');
      const teens = ageCounts(summary.teens_by_age);
      const kids = ageCounts(summary.kids_by_age);
      if (teens || kids) row(['Teens by age', teens, 'Kids by age', kids], [1, 0, 1, 0]);
    }
    for (const block of blocks) {
      row([], [], false, 9);
      for (const values of block) row(values, values.map((_, index) => index % 2 === 0 ? 1 : 0), values.length === 2);
    }

    const cols = columnWidths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
    return `<worksheet xmlns="${worksheetNs}"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols>${cols}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(range => `<mergeCell ref="${range}"/>`).join('')}</mergeCells></worksheet>`;
  }

  const styles = `<styleSheet xmlns="${worksheetNs}">
    <fonts count="3">
      <font><sz val="11"/><color rgb="FF203344"/><name val="Calibri"/></font>
      <font><b/><sz val="11"/><color rgb="FF203344"/><name val="Calibri"/></font>
      <font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    </fonts>
    <fills count="5">
      <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF0F5F7"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF21384C"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFE0ECF0"/><bgColor indexed="64"/></patternFill></fill>
    </fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="4">
      <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
      <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
      <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
      <xf numFmtId="0" fontId="1" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    </cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`;

  function packageParts(name, sheet) {
    return {
      '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="${packageRelNs}"><Relationship Id="rId1" Type="${documentRelNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${worksheetNs}" xmlns:r="${documentRelNs}"><sheets><sheet name="${escapeText(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelNs}"><Relationship Id="rId1" Type="${documentRelNs}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${documentRelNs}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': styles,
      'xl/worksheets/sheet1.xml': sheet
    };
  }

  const names = values => (values ?? []).join('\n');
  const yesNo = value => value === true ? 'Yes' : value === false ? 'No' : '';
  function householdBlock(family) {
    const adults = family.adults ?? [];
    const primary = family.primary_name && !adults.includes(family.primary_name) ? family.primary_name : '';
    const adultLabel = primary && !adults.length ? 'Primary contact' : 'Adults';
    const adultNames = names(primary && adults.length ? [...adults, `Primary contact: ${primary}`] : adults) || primary;
    return [
      [adultLabel, adultNames, 'Teens & kids', names([...(family.teens ?? []), ...(family.kids ?? [])])],
      ['Email', family.email, 'Phone', family.phone],
      ['Address', family.address],
      ['Waiver signed', yesNo(family.waiver_signed), 'Attended', yesNo(family.attendance) || 'Not Known']
    ];
  }

  function individualBlock(person) {
    const rows = [
      ['Name', person.name, 'Age', person.age, 'Email', person.email, 'Phone', person.phone],
      ['Address', person.address]
    ];
    if (person.course_progress || person.follow_up_notes) rows.push(['Course progress', person.course_progress]);
    if (person.follow_up_notes) rows.push(['Follow-up notes', person.follow_up_notes]);
    return rows;
  }

  function build(kind, data) {
    const families = kind === 'households';
    const source = families ? data?.households : data?.individuals;
    if (!['households', 'individuals'].includes(kind) || !Array.isArray(source) || typeof data?.campaign_name !== 'string') {
      throw Error('This workbook could not be generated. Reload and try again.');
    }
    const name = families ? 'Pre-Registration List' : 'Follow-Up List';
    const fileSuffix = families ? 'pre-registration-list' : 'follow-up-list';
    const slug = String(data.campaign_slug || data.campaign_code || data.campaign_name)
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
    const blocks = source.map(families ? householdBlock : individualBlock);
    const widths = families ? [22, 46, 19, 46] : [22, 30, 8, 7, 10, 35, 10, 24];
    const sheet = worksheet(`${data.campaign_name} — ${name}`, families ? data.totals ?? {} : null, blocks, widths);
    return { bytes: zip(packageParts(name, sheet)), filename: `${slug || 'outreach'}-${fileSuffix}.xlsx` };
  }

  window.OutreachRegistrationWorkbooks = { mime, build };
})();
