// Synthetic family, on the public page in the member's existing browser context.
// The caller intercepts form requests before any web traffic leaves the browser.
export async function familyWalk({page,origin,snap,report,forms}) {
  const url = new URL('/food', origin).href
  const r = report.family = {clock:'America/Chicago', schedule:{}, submissions:{}, shots:[]}
  const loc = sel => page.locator(sel).first()
  const fixed = async time => page.clock.setFixedTime(new Date('2026-12-26T'+time+'-06:00'))
  async function shot(name, first, last=first) {
    if (first) await page.evaluate(([first,last])=>{
      const top=document.querySelector(first)?.getBoundingClientRect().top
      const bottom=document.querySelector(last)?.getBoundingClientRect().bottom
      if(top===undefined || bottom===undefined) return
      const gap=(document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0)+12
      const extra=Math.max(0, (innerHeight-gap-(bottom-top))/2)
      window.scrollTo({top:scrollY+top-gap-extra, behavior:'instant'})
    },[first,last])
    await page.evaluate(async()=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      await Promise.allSettled(document.getAnimations().filter(a=>a.playState==='running' && a.effect?.getTiming()?.iterations===1).map(a=>a.finished))
    })
    await snap(name)
    r.shots.push(name)
  }
  async function open(path) {
    const failures=[]
    const received=res=>{
      if(!res.ok() && res.status()>=400) failures.push([res.url(),res.status()])
    }
    const failed=req=>failures.push([req.url(),req.failure()?.errorText])
    page.on('response',received)
    page.on('requestfailed',failed)
    let response
    try { response=await page.goto(path,{waitUntil:'load'}) }
    finally {
      page.off('response',received)
      page.off('requestfailed',failed)
    }
    return {path,url:page.url(),status:response?.status(),failures,...await page.evaluate(()=>({
      title:document.title,food:!!document.querySelector('#foodStatus'),
      viewport:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      styles:Array.from(document.querySelectorAll('link[rel=stylesheet]'),s=>[s.href,!!s.sheet]),
      brokenImages:Array.from(document.images).filter(i=>!i.naturalWidth).map(i=>i.src),
      js:document.querySelector('.menu-btn')?.getAttribute('aria-controls'),
      headerPosition:document.querySelector('.site-header') && getComputedStyle(document.querySelector('.site-header')).position,
      hero:document.querySelector('.food-hero') && getComputedStyle(document.querySelector('.food-hero')).backgroundImage
    }))}
  }
  async function schedule(time) {
    await fixed(time)
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    r.schedule[time]=await page.evaluate(()=>{
      const txt=sel=>document.querySelector(sel)?.innerText
      return {
        time:new Date().toString(),banner:txt('#foodStatus'),title:txt('#foodInfoTitle'),hours:txt('#foodTimeDetail'),
        today:txt('.food-calendar-badge')||null,details:txt('.food-detail-grid'),
        registration:txt('.food-no-registration'),calendar:Array.from(document.querySelectorAll('.food-calendar-row'),e=>e.innerText)
      }
    })
  }
  await fixed('12:59:59')
  r.main=await open(url)
  if(!r.main.food) {
    await shot('food-entry-failed')
    r.slash=await open(url+'/')
    await shot('food-slash')
    if(!r.slash.food) return
  }
  await schedule('12:59:59')
  await shot('food-before','.food-info-card','.food-detail-grid')
  await schedule('13:00:00')
  await shot('food-opens','.food-status-wrap')
  await schedule('13:30:00')
  await shot('food-hero','.food-hero-copy','.food-hero .actions')
  await shot('food-hours','.food-info-card','.food-detail-grid')
  await shot('food-calendar','.food-no-registration','.food-calendar-row')
  await schedule('14:59:59')
  await shot('food-last-second','.food-status-wrap')
  await schedule('15:00:00')
  await shot('food-ended','.food-info-card','.food-detail-grid')
  await schedule('13:30:00')
  const cta = loc('.food-hero a[href="#alerts"]')
  const phone=loc('#foodAlertForm input[name=phone]')
  const email=loc('#foodAlertForm input[name=email]')
  const textCheck=loc('input[value="Text Message"]')
  const emailCheck=loc('input[value="Email"]')
  const submit=loc('#foodSubmit')
  const form=loc('#foodAlertForm')
  const read=async()=>form.evaluate(el=>({
    invalid:Array.from(el.querySelectorAll('input:invalid'),i=>[i.name,i.validationMessage]),
    phoneError:document.querySelector('#foodPhoneError')?.hidden?'':document.querySelector('#foodPhoneError')?.innerText,
    statusVisible:document.querySelector('#foodFormStatus')?.checkVisibility(),
    selected:Array.from(el.querySelectorAll(':checked'),e=>e.value),
    status:document.querySelector('#foodFormStatus')?.innerText,disabled:document.querySelector('#foodSubmit')?.disabled,
    button:document.querySelector('#foodSubmit')?.innerText,phone:el.elements.phone.value,
    success:document.querySelector('.food-success')?.checkVisibility() ? document.querySelector('.food-success').innerText:null,
    overflow:document.documentElement.scrollWidth-innerWidth
  }))
  const enter=async(mobile='8505550142')=>{
    await loc('[name=first-name]').fill('Casey')
    await loc('[name=last-name]').fill('Sample')
    await phone.fill(mobile)
    await email.fill('casey.sample@example.invalid')
  }
  async function send(key,status=200) {
    const before=forms.posts.length
    forms.status=status
    await submit.click()
    if(key==='unavailable'){
      r.working=await read()
      await shot('food-working','.food-field.full','#foodFormStatus')
    }
    await page.waitForFunction(()=>{
      const status=document.querySelector('#foodFormStatus')
      const form=document.querySelector('#foodAlertForm')
      return form?.matches(':invalid') || status?.classList.contains('error') || document.querySelector('#alerts.success')
    },null,{timeout:4000}).catch(()=>{})
    const state={...await read(),posts:forms.posts.slice(before)}
    r.submissions[key]=state
    return state
  }
  async function fresh(mobile) {
    if(page.url()===url+'#alerts') await page.reload({waitUntil:'load'})
    else await page.goto(url+'#alerts',{waitUntil:'load'})
    await enter(mobile)
  }
  await cta.click()
  await page.waitForTimeout(1100)
  r.cta=await page.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect().toJSON()
    return {url:location.href,header:box('.site-header'),heading:box('#alerts h2'),card:box('#alerts'),fields:Array.from(document.querySelectorAll('#foodAlertForm input[required]'),i=>i.name)}
  })
  await shot('food-alerts')
  await enter()
  await send('none')
  await shot('food-none','.food-field.full','#foodFormStatus')
  await textCheck.check()
  r.afterChoice=await read()
  await shot('food-after-choice','.food-field.full','#foodSubmit')
  await fresh()
  await textCheck.check()
  await email.fill('')
  await send('textWithoutEmail')
  await shot('food-missing-email','.food-field.full','#foodSubmit')
  await email.fill('casey.sample@example.invalid')
  await fresh()
  await textCheck.check()
  await shot('food-text','.food-form-grid','#foodSubmit')
  if((await send('text')).success) {await page.waitForTimeout(750);await shot('food-text-confirmed','#alerts')}
  await fresh()
  await emailCheck.check()
  await phone.fill('')
  await send('emailWithoutPhone')
  await shot('food-missing-mobile','.food-field.full','#foodSubmit')
  await phone.fill('8505550142')
  await shot('food-email','.food-form-grid','#foodSubmit')
  if((await send('email')).success) {await page.waitForTimeout(750);await shot('food-email-confirmed','#alerts')}
  await fresh()
  await emailCheck.check()
  await textCheck.check()
  await shot('food-both','.food-form-grid','#foodSubmit')
  const failed=await send('unavailable',503)
  await shot('food-retry','.food-field.full','#foodFormStatus')
  if(!failed.success && !failed.disabled) {
    const retry = await send('retry')
    if(retry.success) {
      await page.waitForTimeout(750)
      await shot('food-confirmed','#alerts')
    }
  }
  await fresh('abc')
  await textCheck.check()
  r.badPhoneValidity=await phone.evaluate(el=>({valid:el.validity.valid,value:el.value,type:el.type,pattern:el.pattern}))
  await send('badPhone')
  await shot('food-bad-phone','.food-field.full','#foodSubmit')
  await phone.fill('850555014')
  await send('shortPhone')
  await shot('food-short-phone','.food-field.full','#foodSubmit')
  await emailCheck.check()
  await phone.fill('8505550142abc')
  await send('mixedPhone')
  await shot('food-mixed-phone','.food-field.full','#foodSubmit')
  await phone.fill('+1 (850) 555-0142')
  r.corrected=await read()
  await shot('food-corrected','.food-field.full','#foodSubmit')
  if((await send('corrected')).success){
    await page.waitForTimeout(750)
    await shot('food-corrected-confirmed','#alerts')
  }
  forms.status=200
  r.slash=await open(url+'/')
  await shot('food-slash')
}
