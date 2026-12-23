// The preview supplies an authenticated read. This page never writes to the ledger.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const snapshot = window.givingReportSnapshot === true;
  const views = {funds:'Funds', routes:'Designations', days:'Daily', entries:'Postings', recurring:'Recurring', queue:'Payment queue'};
  const codes = ['1211','1212','21132','21131','1217','1214','1215','4144'];
  const tabs = Object.keys(views);
  let data, current = 'funds', filter = null, visible, leaving = false;
  const el = (tag, text = '', className = '') => {
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = className;
    return item;
  };
  const text = value => typeof value === 'string' && value.trim() !== '';
  const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const validAmount = row => ['USD','CAD'].includes(row.currency) &&
    typeof row.amount_minor === 'string' && /^-?\d+$/.test(row.amount_minor);
  const validReport = r => {
    if (!r || r.sandbox !== true || r.merchant !== '1376550' || !text(r.as_of) ||
        !Number.isFinite(Date.parse(r.as_of)) || !text(r.timezone) ||
        ![r.entries,r.funds,r.recurring,r.queue].every(Array.isArray) ||
        r.funds.length !== codes.length || !codes.every(code => r.funds.some(f =>
          f.code === code && text(f.name) && typeof f.mapped === 'boolean'))) return false;
    const posted = row => day(row.day) && validAmount(row) && text(row.session_id) &&
      text(row.fund) && text(row.designation);
    return r.entries.every(row => posted(row) && text(row.kind) &&
        (row.transaction_id === null || text(row.transaction_id)) &&
        (row.fund_code === null || r.funds.some(f => f.code === row.fund_code && f.mapped))) &&
      r.queue.every(row => posted(row) && text(row.operation) && ['review','failed'].includes(row.status)) &&
      r.recurring.every(row => validAmount(row) && text(row.donor_id) && text(row.fund) &&
        text(row.status) && (row.next_date === null || day(row.next_date)));
  };

  // An older TEST snapshot may carry a prior statement title. Resolve only
  // exact code/name pairs, leaving historical unlinked data unchanged.
  function fundTitle(code, name) {
    if (code === '1214' && ["Children's",'Kids'].includes(name)) return 'Champion Kids';
    if (code === '1215' && name === 'Youth') return 'Champion Youth';
    if (code === '21132' && name === 'Outreach Monthly Partner') return 'SowGo Outreach Monthly Partner';
    if (code === '21131' && ['Outreach One Time Offering','Outreach One-Time'].includes(name)) return 'SowGo Outreach One Time';
    if (code === '4144' && name === 'St Thomas Mission Trip') return 'St Thomas Missions Payments';
    return name;
  }
  function designationTitle(name) {
    if (name === 'Kids') return 'Champion Kids';
    if (name === 'Youth') return 'Champion Youth';
    return name;
  }

  function amount(minor, grouped = true) {
    const absolute = minor < 0n ? -minor : minor;
    const major = absolute / 100n;
    return (minor < 0n ? '-' : '') + (grouped ? major.toLocaleString('en-US') : String(major)) +
      '.' + String(absolute % 100n).padStart(2,'0');
  }
  // A posted capture can precede settlement. Older responses may have no flag.
  const verified = row => row.settlement_verified === true && text(row.transaction_id);
  const total = (rows, currency) => rows.reduce((n, row) =>
    row.currency === currency ? n + BigInt(row.amount_minor) : n, 0n);
  const summary = rows => [rows.length, total(rows,'USD'), total(rows,'CAD')];
  const groupBy = key => {
    const groups = new Map();
    for (const row of data.entries) {
      if (!verified(row)) continue;
      const name = row[key];
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(row);
    }
    return groups;
  };
  const newest = (a,b) => b.day.localeCompare(a.day);
  const number = title => ({title, style:'number'});
  const status = {title:'Status', style:'status'};
  const order = {title:'Order ID', style:'id'};
  const summaryColumns = [number('Verified postings'),number('Verified net USD'),number('Verified net CAD')];
  const table = (title, note, columns, rows, empty, drill) => ({
    title, note, columns:columns.map(c => typeof c === 'string' ? {title:c} : c), rows, empty, drill,
  });

  function selectView() {
    if (current === 'funds') {
      const groups = groupBy('fund_code');
      const funds = codes.map(code => data.funds.find(f => f.code === code));
      const rows = funds.map(f => [fundTitle(f.code, f.name), f.code, f.mapped ? 'Mapped' : 'Unmapped',
        ...(f.mapped ? summary(groups.get(f.code) || []) : [null,null,null])]);
      const trip = 'Support for Greece/Lebanon Trip';
      const unassigned = groups.get(null) || [];
      const tripEntries = unassigned.filter(e=>e.fund===trip);
      const other = unassigned.filter(e=>e.fund!==trip);
      if (tripEntries.length) rows.push([trip,null,'Unassigned',...summary(tripEntries)]);
      if (other.length) rows.push(['Other verified funds',null,'Unassigned',...summary(other)]);
      const mapped = funds.filter(f => f.mapped).length;
      return table('Giving by fund', mapped + ' of ' + funds.length + ' funds mapped. ' +
        'Support for Greece/Lebanon Trip is unassigned pending David’s accounting code. Select a fund to see its verified postings.',
        ['Fund','Code',status,...summaryColumns], rows, '', row => row[3] > 0 ?
          {field:'fund_code',key:row[1],name:row[0],trip:row[1]===null?row[0]===trip:null} : null);
    }
    if (current === 'routes' || current === 'days') {
      const daily = current === 'days';
      const field = daily ? 'day' : 'designation';
      const groups = [...groupBy(field)].sort(([a],[b]) => daily ? b.localeCompare(a) : a.localeCompare(b));
      // Keep raw destination keys for grouping and drill-down. A shared TEST
      // processor must never collapse distinct destinations into one report.
      const rows = groups.map(([key, entries]) => [daily ? key : designationTitle(key), ...summary(entries)]);
      const keys = new Map(rows.map((row, i) => [row, groups[i][0]]));
      return table(daily ? 'Giving by day' : 'Giving by designation',
        daily ? 'Ledger dates use ' + data.timezone + '. Select a day to see its verified postings.' :
          'Select a designation to see its verified gifts and refunds. Champion Kids and Champion Youth each use a separate designation on shared TEST processor A. Separate settlement is unverified.',
        [daily ? 'Day' : 'Designation', ...summaryColumns],
        rows, 'No verified postings yet.',
        row => ({field,key:keys.get(row),name:row[0]}));
    }
    if (current === 'entries') {
      const entries = data.entries.filter(e => !filter || (verified(e) && e[filter.field] === filter.key &&
          (filter.trip==null || filter.trip===(e.fund==='Support for Greece/Lebanon Trip'))));
      return table(filter ? 'Verified postings · ' + filter.name : 'All ledger postings',
        'Entries awaiting verification are excluded from totals. A refund shows the original gift’s transaction ID.',
        ['Day',{title:'Verification',style:'status'},'Fund','Code','Designation','Entry','Currency',number('Amount'),{title:'Original transaction ID',style:'id'},order],
        entries.sort(newest).map(e => [e.day,verified(e) ? 'Verified' : 'Awaiting verification',fundTitle(e.fund_code,e.fund),e.fund_code,designationTitle(e.designation),e.kind,e.currency,
          BigInt(e.amount_minor),e.transaction_id,e.session_id]), 'No ledger postings to show.');
    }
    if (current === 'recurring') {
      const cadence = new Map([['monthly','Monthly'],['weekly','Weekly'],['biweekly','Every 2 weeks']]);
      return table('Recurring donors', 'Amounts are per scheduled gift. Only verified payments count toward net giving.',
        [{title:'Donor ID',style:'id'},'Fund','Frequency',status,'Next date','Currency',number('Amount')],
        data.recurring.map(r => [r.donor_id,fundTitle(r.fund_code,r.fund),cadence.get(r.frequency) ?? 'Unverified',r.status,r.next_date,r.currency,BigInt(r.amount_minor)]),
        'No recurring gifts are scheduled.');
    }
    return table('Failed payments and reviews',
      'These amounts are excluded from net giving. Verify the gateway result before taking any action.',
      ['Day',status,'Operation','Fund','Designation','Currency',number('Amount'),order],
      [...data.queue].sort(newest).map(r => [r.day,r.status,r.operation,fundTitle(r.fund_code,r.fund),designationTitle(r.designation),
        r.currency,BigInt(r.amount_minor),r.session_id]), 'No payments need review.');
  }

  function draw(view, key = null, focus = false) {
    current = view;
    filter = key;
    for (const id of tabs) {
      const tab = byId('tab-' + id);
      tab.setAttribute('aria-selected',String(current === id));
      tab.tabIndex = current === id ? 0 : -1;
    }
    byId('details').setAttribute('aria-labelledby','tab-' + current);
    visible = selectView();
    byId('title').textContent = visible.title;
    byId('note').textContent = visible.note;
    byId('clear-filter').hidden = !filter;
    byId('export').hidden = snapshot || data.can_export !== true;
    byId('export').disabled = !visible.rows.length || byId('export').hidden;
    const grid = byId('grid');
    grid.replaceChildren();
    if (visible.rows.length) {
      const region = el('div','','scroll');
      region.tabIndex = 0;
      region.setAttribute('role','region');
      region.setAttribute('aria-labelledby','title');
      const result = el('table');
      result.setAttribute('aria-labelledby','title');
      const header = result.createTHead().insertRow();
      for (const column of visible.columns) {
        const th = el('th',column.title,column.style);
        th.scope = 'col';
        header.append(th);
      }
      const body = result.createTBody();
      for (const row of visible.rows) {
        const tr = body.insertRow();
        const drill = visible.drill?.(row);
        row.forEach((value,index) => {
          const td = tr.insertCell();
          td.className = visible.columns[index].style || '';
          td.dataset.label = visible.columns[index].title;
          if (!index && drill) {
            const button = el('button',value,'link');
            button.type = 'button';
            button.onclick = () => draw('entries',drill,true);
            td.append(button);
          } else if (td.className === 'status') {
            const tone = value === 'failed' ? 'failed' :
              ['review','Unmapped','Unassigned','paused','Awaiting verification'].includes(value) ? 'attention' : '';
            td.append(el('span',value[0].toUpperCase()+value.slice(1),'badge '+tone));
          } else td.textContent = typeof value === 'bigint' ? amount(value) : (value ?? '—');
        });
      }
      region.append(result);
      grid.append(region);
    } else grid.append(el('p',visible.empty,'empty'));
    if (focus) byId('details').focus();
  }

  function csvCell(value) {
    if (typeof value === 'bigint') return amount(value,false);
    const raw = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g,' ');
    // Prevent formula execution even when spreadsheet software trims whitespace.
    const safe = /^[\s\u200b-\u200f\ufeff]*[=+@-]/u.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"','""') + '"';
  }
  function viewCsv() {
    const lines = [visible.columns.map(c => c.title), ...visible.rows];
    return lines.map(row => row.map(csvCell).join(',')).join('\r\n');
  }
  byId('export').onclick = () => {
    if (snapshot || leaving || !visible?.rows.length || data?.can_export !== true) return;
    // Fetch the signed-in report again. Only export the exact view reviewed.
    load({csv:viewCsv(),filter});
  };
  function offerDownload(request) {
    const allowed = data.can_export === true;
    const csv = allowed ? viewCsv() : null;
    if (!allowed || !visible.rows.length || csv !== request.csv) {
      byId('issue').textContent = allowed ?
        'This report changed. Review the updated figures before exporting again.' :
        'You can view this report. CSV export permission is required to download it.';
      byId('issue').hidden = false;
      return;
    }
    const link = el('a');
    link.download = 'giving-test-1376550-' + current + '-' + new Date(data.as_of).toISOString().slice(0,10) + '.csv';
    link.href = URL.createObjectURL(new Blob(['\ufeff',csv,'\r\n'],{type:'text/csv;charset=utf-8'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
  }

  tabs.forEach((id,i) => {
    const tab = el('button',views[id]);
    tab.type = 'button';
    tab.id = 'tab-' + id;
    tab.setAttribute('aria-controls','details');
    tab.setAttribute('role','tab');
    tab.onclick = () => draw(id);
    tab.onkeydown = event => {
      const move = {Home:0, End:tabs.length-1, ArrowLeft:(i+tabs.length-1)%tabs.length, ArrowRight:(i+1)%tabs.length};
      if (!Object.hasOwn(move,event.key)) return;
      event.preventDefault();
      const next = tabs[move[event.key]];
      draw(next);
      byId('tab-' + next).focus();
    };
    byId('views').append(tab);
  });
  byId('queue-link').onclick = () => draw('queue',null,true);
  byId('clear-filter').onclick = () => draw('entries',null,true);

  function clearReport() {
    data = visible = null;
    byId('refresh').disabled = true;
    byId('report').hidden = byId('issue').hidden = true;
    byId('export').disabled = true;
    byId('grid').replaceChildren();
    for (const id of ['usd','cad','usd-lines','cad-lines','queue-count','queue-breakdown','title','note']) byId(id).textContent = '';
  }
  function leave() {
    leaving = true;
    clearReport();
  }
  window.addEventListener('pagehide',leave);
  byId('staff-logout').addEventListener('click',leave);

  async function load(request = null) {
    if (leaving) return;
    clearReport();
    byId('as-of').textContent = 'Checking finance access…';
    try {
      const response = await window.readGivingReport();
      if (leaving) return;
      if (!validReport(response)) throw Error();
      const time = new Intl.DateTimeFormat('en-US',{
        dateStyle:'medium',timeStyle:'short',timeZone:response.timezone
      }).format(new Date(response.as_of));
      data = response;
      byId('as-of').textContent = 'All dates · ' + (snapshot ? 'Snapshot ' : 'Updated ') + time + ' · ' + data.timezone;
      for (const currency of ['USD','CAD']) {
        const id = currency.toLowerCase();
        const lines = data.entries.filter(r => r.currency === currency);
        const confirmed = lines.filter(verified);
        const waiting = lines.length - confirmed.length;
        byId(id).textContent = '$' + amount(total(confirmed,currency));
        const counts = byId(id + '-lines');
        counts.textContent = lines.length + (lines.length === 1 ? ' posting' : ' postings') + ' · ';
        counts.append(el('span',waiting + ' awaiting verification',waiting ? 'waiting' : ''));
      }
      const count = data.queue.length;
      const review = data.queue.filter(row => row.status === 'review').length;
      byId('queue-count').textContent = String(count);
      byId('queue-breakdown').textContent = review + ' in review · ' + (count - review) + ' failed';
      draw(current,request?.filter);
      byId('report').hidden = false;
      if (request) offerDownload(request);
    } catch {
      if (leaving) return;
      clearReport();
      byId('as-of').textContent = 'Report unavailable';
      byId('issue').textContent = snapshot ?
        'This TEST snapshot could not be verified. Request a new report from the finance team.' :
        !byId('staff-logout').hidden ? 'Your TEST report is unavailable. Check your finance permissions or sign out.' :
        'Sign in through the TEST staff workspace with finance access, then refresh. Only verified TEST reports can be displayed.';
      byId('issue').hidden = false;
    } finally {
      byId('refresh').disabled = leaving;
    }
  }
  byId('refresh').hidden = snapshot;
  byId('refresh').onclick = () => load();
  load();
})();
