import {test,expect,type Page} from '@playwright/test';

import {installNativeBridge,type NativeWindow} from './native-bridge';

test.beforeEach(async({page})=>{await installNativeBridge(page);});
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
  await page.getByRole('button',{name:'Погода для польотів',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Інструменти',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
  await back(page);
  await expect.poll(()=>page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(1);
  await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Налаштування',exact:true})).toBeVisible();
  await back(page);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Android Back protects an unsaved drone card and consumes cancellation',async({page})=>{
  await page.goto('/');
 await expect(page.getByRole('navigation',{name:'Навігація Android',exact:true}).getByRole('button',{name:'Інструменти',exact:true}).locator('[data-fpv-icon="propeller-wrench"]')).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Навігація Android',exact:true}).getByRole('button',{name:'Налаштування',exact:true}).locator('[data-fpv-icon="flight-controller"]')).toBeVisible();
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
  await page.getByLabel('Назва дрона',{exact:true}).fill('Unsaved drone');
  await back(page);
  const dialog=page.getByRole('dialog',{name:'Картку не збережено'});
  await expect(dialog).toBeVisible();
  await back(page);
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Назва дрона',{exact:true})).toHaveValue('Unsaved drone');
  expect(await page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(0);
  await back(page);
  await dialog.getByRole('button',{name:'Закрити картку',exact:true}).click();
  await expect(page.getByRole('form',{name:'Власна збірка'})).toBeHidden();
  await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
});


test('Android safe area keeps controls inside system bars and follows viewport changes',async({page},testInfo)=>{
  await page.setViewportSize({width:393,height:851});
  await page.goto('/');
  const header=page.locator('.android-drone-list > header');
  const nav=page.getByRole('navigation',{name:'Навігація Android'});
  async function setInsets(top:number,right:number,bottom:number,left:number){
    await page.evaluate(({top,right,bottom,left})=>{
      for(const [side,value] of Object.entries({top,right,bottom,left}))document.documentElement.style.setProperty('--safe-area-inset-'+side,value+'px');
    },{top,right,bottom,left});
  }
  async function expectBounds(top:number,right:number,bottom:number,left:number){
    const viewport=page.viewportSize()!;
    await expect.poll(async()=>Math.round((await page.locator('.native-android').boundingBox())!.y)).toBe(0);
    const headerBox=(await header.boundingBox())!;
    const navBox=(await nav.boundingBox())!;
    expect(Math.round(headerBox.x)).toBeGreaterThanOrEqual(left);
    expect(Math.round(headerBox.x+headerBox.width)).toBeLessThanOrEqual(viewport.width-right);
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
  await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
  expect(await page.locator('.android-drone-editor-content').evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  await page.getByRole('form').getByRole('button',{name:'Скасувати',exact:true}).click();
  await page.getByRole('dialog',{name:'Картку не збережено'}).getByRole('button',{name:'Закрити картку',exact:true}).click();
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

test('Graphite themes persist, follow system appearance and keep resources out of Android',async({page},testInfo)=>{
 await page.emulateMedia({colorScheme:'dark'});
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Навігація Android'});
 await nav.getByRole('button',{name:'Інструменти',exact:true}).click();
 await expect(page.getByRole('button',{name:/Корисні джерела/})).toHaveCount(0);
 await expect(page.locator('.native-tool-list>button')).toHaveCount(2);
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 const theme=page.getByRole('button',{name:'Тема',exact:true});
 const picker=page.getByRole('dialog',{name:'Тема',exact:true});
 await theme.click();
 await expect(picker).toBeVisible();
 await expect(picker.getByRole('button',{name:'Темна',exact:true})).toHaveAttribute('aria-pressed','true');
 await back(page);
 await expect(picker).toBeHidden();
 await expect(theme).toBeFocused();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await theme.click();
 await picker.getByRole('button',{name:'Світла',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await expect.poll(()=>page.evaluate(()=>(window as NativeWindow).nativeState.systemBars.at(-1))).toBe('LIGHT');
 await page.reload();
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 await expect(theme).toContainText('Світла');
 await theme.click();
 await expect(picker.getByRole('button',{name:'Світла',exact:true})).toHaveAttribute('aria-pressed','true');
 await picker.getByRole('button',{name:'Як у системі',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.emulateMedia({colorScheme:'light'});
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await theme.click();
 await picker.getByRole('button',{name:'Темна',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 const shot=testInfo.outputPath('graphite-settings.png');await page.screenshot({path:shot});await testInfo.attach('Graphite settings',{path:shot,contentType:'image/png'});
});

test('Android language picker uses an app dialog and persists a picked language',async({page})=>{
 await page.setViewportSize({width:320,height:550});
 await page.goto('/');
 const openSettings=(label:string)=>page.getByRole('navigation').getByRole('button',{name:label,exact:true}).click();
 await openSettings('Налаштування');
 const language=page.getByRole('button',{name:'Мова',exact:true});
 const picker=page.getByRole('dialog',{name:'Мова',exact:true});
 await expect(page.locator('.native-settings select')).toHaveCount(0);
 await language.click();
 await expect(picker.getByRole('button',{name:'Українська',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(picker.getByRole('button',{name:'Українська',exact:true})).toBeFocused();
 await picker.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(picker).toBeHidden();
 await expect(language).toBeFocused();
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
 await language.click();
 await picker.getByRole('button',{name:'English',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await openSettings('Settings');
 const englishTrigger=page.getByRole('button',{name:'Language',exact:true});
 await expect(englishTrigger).toContainText('English');
 await englishTrigger.click();
 const englishPicker=page.getByRole('dialog',{name:'Language',exact:true});
 await expect(englishPicker.getByRole('button',{name:'English',exact:true})).toHaveAttribute('aria-pressed','true');
 await back(page);
 await expect(englishPicker).toBeHidden();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
});

test('invalid appearance settings do not overwrite the stored source',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('fpv-workbench:appearance:v1','{broken'));
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Збережені налаштування не змінено');
 await expect(page.getByRole('button',{name:'Тема',exact:true})).toBeDisabled();
 expect(await page.evaluate(()=>localStorage.getItem('fpv-workbench:appearance:v1'))).toBe('{broken');
});

test('Android button labels stay readable at large system text sizes',async({page},testInfo)=>{
  await page.setViewportSize({width:320,height:720});
  await page.goto('/');
  const nav=page.getByRole('navigation',{name:'Навігація Android'});
  const settings=nav.getByRole('button',{name:'Налаштування',exact:true});
  const inspect = (el: HTMLElement) => {
    const rect=el.getBoundingClientRect();
    const range=document.createRange();
    range.selectNodeContents(el);
    const boxes=[...range.getClientRects()].filter(box=>box.width>0&&box.height>0);
    return {
      hitHeight: rect.height,
      fits: boxes.every(box=>box.left>=rect.left-1&&box.right<=rect.right+1),
      inside: rect.left>=0&&rect.right<=innerWidth+1,
    };
  };
  const assertFit=async(button:ReturnType<Page['getByRole']>)=>{
    await expect(button).toBeVisible();
    const bounds=await button.evaluate(inspect);
    expect(bounds.hitHeight).toBeGreaterThanOrEqual(48);
    expect(bounds.fits).toBe(true);
    expect(bounds.inside).toBe(true);
  };
  await assertFit(settings);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  for(const label of ['Дрони','Інструменти','Налаштування']) {
    await assertFit(nav.getByRole('button',{name:label,exact:true}));
  }
  const settingsLabel=settings.locator('span').last();
  const lines=await settingsLabel.evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter(rect=>rect.width>0).length;
  });
  expect(lines).toBe(1);
  await settings.click();
  await page.getByRole('button',{name:'Оновлення',exact:true}).click();
  const check=page.getByRole('button',{name:'Перевірити оновлення',exact:true});
  await assertFit(check);
  const longLabel=await check.evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    return {size:getComputedStyle(el).fontSize,lines:[...range.getClientRects()].filter(rect=>rect.width>0).length};
  });
  expect(longLabel).toEqual({size:'28px',lines:2});
  await check.scrollIntoViewIfNeeded();
  await expect(check).toBeInViewport({ratio:1});
  const shot=testInfo.outputPath('android-large-button-labels.png');
  await page.screenshot({path:shot});
  await testInfo.attach('Android Ukrainian labels at 320px and 200%',{path:shot,contentType:'image/png'});
  await back(page);
  await nav.getByRole('button',{name:'Дрони',exact:true}).click();
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
  const editor=page.getByRole('form',{name:'Власна збірка'});
  await assertFit(editor.getByRole('button',{name:'Створити дрон',exact:true}));
  await assertFit(editor.getByRole('button',{name:'Скасувати',exact:true}));
  await editor.getByRole('button',{name:'Скасувати',exact:true}).click();
  await page.getByRole('dialog',{name:'Картку не збережено'}).getByRole('button',{name:'Закрити картку',exact:true}).click();
  await expect(editor).toBeHidden();
});

test('Android settings put the current sorting value below the title at narrow widths',async({page})=>{
 await installNativeBridge(page);
 await page.setViewportSize({width:320,height:620});
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування'}).click();
 const row=page.getByRole('button',{name:'Сортування за замовчуванням',exact:true});
 const label=await row.locator('strong').boundingBox();
 const value=await row.locator('.android-preference-value').boundingBox();
 expect(value!.y).toBeGreaterThanOrEqual(label!.y+label!.height);
 expect(value!.x).toBeCloseTo(label!.x,0);
 expect(await page.getByRole('main').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
});
