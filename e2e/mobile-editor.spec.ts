import {expect,test,type Page} from '@playwright/test';
import {installNativeBridge} from './native-bridge';

async function openDroneEditor(page:Page,ios:boolean){
 await page.setViewportSize({width:320,height:640});
 if(ios)await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 else await installNativeBridge(page);
 await page.goto('/');
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
}

for(const ios of [true,false]){
 test(`${ios?'iOS':'Android'} editor save stays above the keyboard and long labels wrap`,async({page})=>{
  await openDroneEditor(page,ios);
  const form=page.locator('.entry-editor');
  const name=page.getByLabel('Назва дрона',{exact:true});
  const save=page.getByRole('button',{name:'Створити дрон',exact:true});
  const actionHeight=(await save.boundingBox())!.height;
  await name.fill('Keyboard fixture');
  const bounds=await page.evaluate(()=>{
   // A visual-only viewport resize + pan (as opposed to changing window.innerHeight).
   const viewport=window.visualViewport!;
   const dimensions={height:window.innerHeight-240,offsetTop:28,scale:1};
   for(const key of ['height','offsetTop','scale'] as const)Object.defineProperty(viewport,key,{configurable:true,get:()=>dimensions[key]});
   viewport.dispatchEvent(new Event('resize'));
   viewport.dispatchEvent(new Event('scroll'));
   return {top:dimensions.offsetTop,bottom:dimensions.height+dimensions.offsetTop};
  });
  await expect.poll(async()=>(await form.boundingBox())!.y).toBeGreaterThanOrEqual(bounds.top);
  const longText='Створити дрон і зберегти заповнену картку для пізнішого редагування';
  await save.evaluate((button,label)=>{button.textContent=label;},longText);
  const wrapped=page.getByRole('button',{name:longText,exact:true});
  await expect.poll(async()=>(await wrapped.boundingBox())!.height).toBeGreaterThan(actionHeight);
  await expect.poll(async()=>{const b=(await wrapped.boundingBox())!;return b.y+b.height;}).toBeLessThanOrEqual(bounds.bottom);
  expect(await form.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await page.evaluate(()=>{
   const viewport=window.visualViewport!;
   Reflect.deleteProperty(viewport,'height');
   Reflect.deleteProperty(viewport,'offsetTop');
   Reflect.deleteProperty(viewport,'scale');
   viewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(()=>form.evaluate(el=>el.style.getPropertyValue('--editor-viewport-bottom'))).toBe('0px');
  // Restore the synthetic label before React updates the form after submit.
  await wrapped.evaluate(button=>{button.textContent='Створити дрон';});
  await save.click();
  await expect(page.getByRole('heading',{name:'Keyboard fixture',exact:true})).toBeVisible();
 });
}

test('iOS editor Cancel, Escape and edge Back use the same unsaved guard',async({page})=>{
 await openDroneEditor(page,true);
 const editor=page.locator('.entry-editor');
 const name=page.getByLabel('Назва дрона',{exact:true});
 await name.fill('Unsaved fixture');
 const ask=page.getByRole('dialog',{name:'Картку не збережено'});
 const dismiss=ask.getByRole('button',{name:'Скасувати',exact:true});
 for(const back of ['button','keyboard','edge']){
  if(back==='button')await editor.getByRole('button',{name:'Скасувати',exact:true}).click();
  else if(back==='keyboard')await name.press('Escape');
  else await page.evaluate(()=>{
   for(const phase of ['tracking','finished'])window.dispatchEvent(new CustomEvent('fpv:ios-edge-back',{detail:{phase,progress:0.5}}));
  });
  await expect(ask).toBeVisible();
  await dismiss.click();
  await expect(name).toHaveValue('Unsaved fixture');
 }
});
