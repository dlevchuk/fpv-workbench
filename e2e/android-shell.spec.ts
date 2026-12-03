import {test,expect,type Page} from '@playwright/test';

type NativeState={listeners:Record<string,()=>void>;minimized:number};
type NativeWindow=Window&{androidBridge:object;nativeState:NativeState;Capacitor:object};

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    const win=window as NativeWindow;
    win.androidBridge={};
    win.nativeState={listeners:{},minimized:0};
    let id=0;
    win.Capacitor={
      PluginHeaders:[{name:'App',methods:[{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'},{name:'minimizeApp',rtype:'promise'}]}],
      nativeCallback:(_plugin:string,method:string,_options:unknown,callback:()=>void)=>{
        if(method!=='addListener')throw new Error('Unexpected native callback');
        const key=String(++id);win.nativeState.listeners[key]=callback;return key;
      },
      nativePromise:async(_plugin:string,method:string,options:{callbackId?:string})=>{
        if(method==='removeListener')delete win.nativeState.listeners[options.callbackId!];
        else if(method==='minimizeApp')win.nativeState.minimized++;
        else throw new Error('Unexpected native method: '+method);
      },
    };
  });
});
async function back(page:Page){
  await expect.poll(()=>page.evaluate(()=>Object.keys((window as NativeWindow).nativeState.listeners).length)).toBe(1);
  await page.evaluate(()=>Object.values((window as NativeWindow).nativeState.listeners).forEach(callback=>callback()));
}

test('Android touch navigation and Back follow the screen hierarchy',async({page},testInfo)=>{
  await page.goto('/?demo=1');
  const nav=page.getByRole('navigation',{name:'Навігація Android'});
  await expect(nav).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Вкладки інструментів',includeHidden:true})).toBeHidden();
  await nav.getByRole('button',{name:'Інструменти',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Інструменти',exact:true})).toBeVisible();
  const screenshot=testInfo.outputPath('android-tools.png');
  await page.screenshot({path:screenshot});
  await testInfo.attach('Android tools preview',{path:screenshot,contentType:'image/png'});
  await page.getByRole('button',{name:/Погода для польотів Прогноз/}).click();
  await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Інструменти',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Демо-кабінет',exact:true})).toBeVisible();
  await back(page);
  await expect.poll(()=>page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(1);
  await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Налаштування',exact:true})).toBeVisible();
  await back(page);
  const guide=page.getByRole('navigation',{name:'Знайомство з Workbench'});
  await guide.getByRole('button',{name:/3\. Порівняти конфіги/}).click();
  await back(page);
  await expect(page.getByRole('heading',{name:'Freestyle 5″',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Демо-кабінет',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Android Back protects an unsaved drone card and consumes cancellation',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await page.getByLabel('Назва *',{exact:true}).fill('Unsaved drone');
  page.once('dialog',dialog=>dialog.dismiss());
  await back(page);
  await expect(page.getByLabel('Назва *',{exact:true})).toHaveValue('Unsaved drone');
  expect(await page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(0);
  page.once('dialog',dialog=>dialog.accept());
  await back(page);
  await expect(page.getByRole('form',{name:'Редагування картки дрона'})).toBeHidden();
  await expect(page.getByRole('heading',{name:'Мій кабінет',exact:true})).toBeVisible();
});


test('Android safe area keeps controls inside system bars and follows viewport changes',async({page},testInfo)=>{
  await page.setViewportSize({width:393,height:851});
  await page.goto('/');
  const header=page.locator('.ide-titlebar');
  const nav=page.getByRole('navigation',{name:'Навігація Android'});
  async function setInsets(top:number,right:number,bottom:number,left:number){
    await page.evaluate(({top,right,bottom,left})=>{
      for(const [side,value] of Object.entries({top,right,bottom,left}))document.documentElement.style.setProperty('--safe-area-inset-'+side,value+'px');
    },{top,right,bottom,left});
  }
  async function expectBounds(top:number,right:number,bottom:number,left:number){
    const viewport=page.viewportSize()!;
    await expect.poll(async()=>Math.round((await header.boundingBox())!.y)).toBe(top);
    const headerBox=(await header.boundingBox())!;
    const navBox=(await nav.boundingBox())!;
    expect(Math.round(headerBox.x)).toBe(left);
    expect(Math.round(headerBox.x+headerBox.width)).toBe(viewport.width-right);
    expect(Math.round(navBox.y+navBox.height)).toBe(viewport.height-bottom);
    expect(await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}))).toEqual({width:viewport.width,height:viewport.height});
  }
  // Modern WebView: Capacitor reports the system bars/cutout as CSS insets.
  await setInsets(32,0,24,0);
  await expectBounds(32,0,24,0);
  const screenshot=testInfo.outputPath('android-safe-area.png');
  await page.screenshot({path:screenshot});
  await testInfo.attach('Android safe area preview',{path:screenshot,contentType:'image/png'});
  // Landscape cutout and side bars must also be respected.
  await page.setViewportSize({width:851,height:393});
  await setInsets(0,20,16,40);
  await expectBounds(0,20,16,40);
  // A shorter visible area still keeps navigation accessible and scrolls the form.
  await page.setViewportSize({width:393,height:420});
  await setInsets(32,0,0,0);
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await expectBounds(32,0,0,0);
  expect(await page.locator('.editor-content').evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  // Older WebView: native padding already consumed insets; do not add them twice.
  await setInsets(0,0,0,0);
  await expectBounds(0,0,0,0);
  // Demo hints must not displace the navigation when screen height is limited.
  await page.setViewportSize({width:393,height:300});
  await page.goto('/?demo=1');
  await setInsets(32,0,24,0);
  await expectBounds(32,0,24,0);
  await expect(page.locator('.demo-walkthrough')).toBeHidden();
  expect(await page.locator('.ide-layout').evaluate(el=>el.clientHeight>0)).toBe(true);
});
