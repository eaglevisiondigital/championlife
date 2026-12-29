(() => {
  'use strict';
  const held = document.body.dataset.held === 'true';
  const alerts = document.getElementById('alerts');
  const screen = document.getElementById('example');
  const samples = [
    {id:'a',status:'pending',canName:false,anonymous:true,recognitionConsent:true},
    {id:'b',status:'pending',canName:true,anonymous:false,recognitionConsent:true},
    {id:'c',status:'private',canName:false,anonymous:false,recognitionConsent:false}
  ];
  let visible, timer, locked=false;
  const host = held ? null : window.SoulFuelStaff;
  function draw(rows){
    alerts.replaceChildren();
    for(const item of rows){
      const row = document.createElement('article');
      const title = document.createElement('strong');
      const publishable = item.recognitionConsent===true && item.status==='pending';
      const removable = item.status==='published';
      title.textContent = publishable ? (item.anonymous?'Anonymous thanks only':'First name approved by donor') :
        removable?'Acknowledgment approved':item.status==='hidden'?'Hidden':'Private gift';
      row.append(title);
      const controls=document.createElement('div');
      function add(text,decision){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=text;
        button.onclick=async()=>{
          if(locked) return;
          locked=true;
          try{
            if(held){
              item.status=decision==='hide'?'hidden':'published';
              if(decision!=='hide'){
                screen.textContent=decision==='name'?'Thank you, Jo, for supporting SowGo Outreach!':
                  'Thank you to an anonymous supporter of SowGo Outreach!';
                clearTimeout(timer);
                visible=item.id;
                timer=setTimeout(()=>screen.textContent='No acknowledgment on screen.',8000);
              }else if(visible===item.id)screen.textContent='No acknowledgment on screen.';
              draw(samples);
            }else{
              if(!(await host.request({action:'moderate',id:item.id,decision})).ok)throw Error('Held');
              await refresh();
            }
          }catch{screen.textContent='Refresh alerts to confirm the decision. No automatic retry.';}
          finally{locked=false;}
        };
        controls.append(button);
      }
      if(publishable){
        add('Thank anonymously','anonymous');
        if(item.canName===true && item.anonymous===false)add('Approve first name','name');
      }
      if(publishable||removable)add('Hide','hide');
      row.append(controls);
      alerts.append(row);
    }
  }
  async function refresh(){
    if(held)return draw(samples);
    if(!host)return;
    const result=await host.request({action:'alerts',stream:host.stream});
    if(Array.isArray(result.alerts))draw(result.alerts);
  }
  refresh().catch(()=>{alerts.textContent='Staff access required.';});
  if(host)host.subscribe(()=>refresh().catch(()=>alerts.replaceChildren()));
})();
