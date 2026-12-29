// Playwright route, used only with offline:true. There is no network pass-through.
import assert from 'node:assert/strict';

export function fieldsFixture(route,current,key,token) {
    const req=route.request();
    const {origin,pathname,searchParams}=new URL(req.url());
    assert.equal(origin,'https://secure.nmi.com');
    const reply = json => route.fulfill({status:200,json,headers:{'Access-Control-Allow-Origin':'*'}});
      if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers:{
        'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST',
        'Access-Control-Allow-Headers':'content-type'}});
      if (pathname === '/token/api/create' && req.method()==='POST') {
        current.created++;
        assert.equal(new URLSearchParams(req.postData()).get('tokenizationKey'),key);
        return reply({merchantId:'1370202',testMode:true,currencies:['USD','CAD'],token,...current.info});
      }
      if (pathname === '/token/inline.php' && req.method()==='GET') {
        const id = searchParams.get('elementId');
        if (searchParams.get('token') === 'placeholder') return route.fulfill({contentType:'text/html',body:'<p></p>'});
        current.fields.push(id);
        assert.equal(searchParams.get('token'),token);
        assert(['ccnumber','ccexp','cvv'].includes(id));
        return route.fulfill({contentType:'text/html',body:`
          <script>
            const id = ${JSON.stringify(id)};
            parent.postMessage({action:'resize',fieldId:id,height:40},'*');
            window.complete = () => parent.postMessage({action:'nmi-input', elementId:id, isValid:true},'*');
          </script>
        `});
      }
      if (pathname === '/token/api/lookup' && req.method()==='POST') {
        assert.equal(JSON.parse(req.postData()).tokenId,token);
        current.lookups++;
        return reply({merchantId:'1370202',testMode:true,card:{number:'synthetic-do-not-copy'},...current.lookup});
      }
    throw Error('Unrecognized secure field fixture');
}
