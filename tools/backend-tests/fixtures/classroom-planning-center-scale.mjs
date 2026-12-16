export function largeExport() {
  const rows = ['Household ID,Child ID,Child First Name,Child Last Name,Parent First Name,Parent Last Name,Parent Email,Date of Birth,Own Treats'];
  for (let i = 0; i < 1666; i++) {
    const home = i % 1100;
    rows.push(`hh${home},p${i},Child${i},Family${home},Guardian,Family${home},family${home}@example.test,9/4/2019,No`);
  }
  return rows.join('\r\n');
}

// The same identities in a People export with one primary contact and two
// children per home. Trailing rows deliberately exercise fourteen exclusion classes.
export function mixedExport() {
  const rows = ['Household ID,Person ID,First Name,Last Name,Child,Household Relationship,Email,Birthday,Medical Notes'];
  for (let i = 0; i < 550; i++) {
    rows.push(`hh${i},a${i},Guardian,Family${i},No,Primary Contact,family${i}@example.test,,`);
    rows.push(`hh${i},p${i},Child${i},Family${i},Yes,Child,,9/4/2019,"Call, then\ncheck in."`);
    rows.push(`hh${i},p${1100 + i},Child${1100 + i},Family${i},Yes,Child,,9/4/2019,`);
  }
  return '\uFEFF' + rows.concat([
    'short,row',
    ',no-home,Lee,Example,Yes,Child,,,',
    'hh0,,Lee,Example,Yes,Child,,,',
    'hh0,missing-name,,Example,Yes,Child,,,',
    'hh0,invalid-date,Lee,Example,Yes,Child,,2/30/2020,',
    'hh0,flag,Lee,Example,Maybe,Child,,,',
    'other,bad-email,Avery,Test,No,Adult,invalid-email,,',
    'other,no-adult,Lee,Test,Yes,Child,,,',
    'hh0,same-child,Lee,Example,Yes,Child,,,',
    'hh549,same-child,Lee,Example,Yes,Child,,,',
    'hh0,role,Lee,Example,No,Child,,,',
    'hh0,unknown,Lee,Example,,,,,',
    'hh0,spouse,River,Example,No,Spouse,river@example.test,,',
    'alone,adult,Charlie,Test,No,Adult,charlie@example.test,,',
    'hh0,future,Lee,Example,Yes,Child,,9999-01-01,',
    ',,,,,,,,'
  ]).join('\r\n');
}
