import {expect,test} from '@playwright/test';

test('iOS gets the mobile workspace, local records and no Android updater',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}});
 });
 await page.goto('/');
 await expect(page.getByRole('navigation',{name:'Навігація',exact:true}).getByRole('button',{name:'Інструменти',exact:true}).locator('[data-fpv-icon="propeller-wrench"]')).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Навігація',exact:true}).getByRole('button',{name:'Налаштування',exact:true}).locator('[data-fpv-icon="flight-controller"]')).toBeVisible();
 const nav=page.getByRole('navigation',{name:'Навігація',exact:true});
 await expect(nav).toBeVisible();
 await expect(page.getByRole('button',{name:'Демо',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
 await page.getByLabel('Назва дрона',{exact:true}).fill('iOS fixture');
 await page.getByRole('button',{name:'Створити дрон',exact:true}).click();
 await expect(page.getByRole('heading',{name:'iOS fixture',exact:true})).toBeVisible();
 const components=page.getByRole('region',{name:'Комплектація'});
 const editComponents=components.getByRole('button',{name:'Редагувати картку'});
 await expect(editComponents).toBeVisible();
 expect((await editComponents.boundingBox())?.height).toBeGreaterThanOrEqual(44);
 await editComponents.click();
 await expect(page.getByRole('form',{name:'Редагувати дрон'})).toBeVisible();
 await page.getByRole('button',{name:'Скасувати',exact:true}).click();
 await page.getByRole('dialog',{name:'Картку не збережено'}).getByRole('button',{name:'Закрити картку'}).click();
 await expect(editComponents).toBeFocused();
 const cardTabs=page.getByRole('navigation',{name:'Розділи картки'});
 await expect(cardTabs.getByRole('button')).toHaveText(['Огляд','Конфігурації','Примітки']);
 const flightLink=page.getByRole('region',{name:'Огляд',exact:true}).getByRole('button',{name:/^Наліт/});
 await flightLink.click();
 await expect(page.getByRole('region',{name:'Журнал польотів дрона'})).toBeFocused();
 await page.locator('.android-drone-heading').getByRole('button',{name:'Назад',exact:true}).click();
 await expect(flightLink).toBeFocused();
 await page.getByRole('button',{name:'Додаткові дії',exact:true}).click();
 await page.getByRole('group',{name:'Додаткові дії',exact:true}).getByRole('button',{name:'Історія',exact:true}).click();
 await expect(page.getByRole('button',{name:'Додати конфіг',exact:true})).toHaveCount(0);
 const filter=page.getByRole('button',{name:'Тип: Усі'});
 await filter.click();
 await page.getByRole('dialog',{name:'Фільтр історії'}).getByRole('button',{name:'Примітки',exact:true}).click();
 await expect(page.getByRole('button',{name:'Тип: Примітки'})).toBeVisible();
 await cardTabs.getByRole('button',{name:'Конфігурації',exact:true}).click();
 await expect(page.getByRole('button',{name:'Додати конфіг',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:/^iOS fixture Власна збірка/})).toBeVisible();
 await nav.getByRole('button',{name:'Налаштування'}).click();
 await expect(page.getByText('Оновлення',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Резервні копії',exact:true})).toBeVisible();
 await expect(page.getByText('Створення ZIP, відновлення',{exact:true})).toHaveCount(0);
 await nav.getByRole('button',{name:'Інструменти'}).click();
 await expect(page.getByRole('button',{name:'Погода для польотів'})).toBeVisible();
});

test('iOS channel form and stepper fit a narrow viewport without sideways scrolling',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.setViewportSize({width:320,height:620});
 await page.goto('/');
 await page.getByRole('button',{name:'Інструменти',exact:true}).click();
 await page.getByRole('button',{name:'Розподіл відеоканалів',exact:true}).click();
 await expect(page.getByText('Вкажи зайняті канали. Решту підберемо.',{exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Розподіл відеоканалів',exact:true})).toBeInViewport({ratio:1});
 const more=page.getByRole('button',{name:'Додати пілота',exact:true});
 await expect(more).toBeInViewport({ratio:1});
 await more.click();
 const pane=page.getByRole('main');
 expect(await pane.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 await page.getByRole('button',{name:'Підібрати варіанти',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Варіанти розподілу',exact:true})).toBeVisible();
 expect(await pane.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
});

test('iOS floating navigation and controls respect landscape safe areas',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.setViewportSize({width:700,height:360});
 await page.goto('/');
 const shell=page.locator('.native-ios');
 await shell.evaluate(el=>{
  el.setAttribute('style','--safe-area-inset-top: 20px; --safe-area-inset-left: 45px; --safe-area-inset-right: 25px; --safe-area-inset-bottom: 20px');
 });
 const nav=page.getByRole('navigation',{name:'Навігація',exact:true});
 const bounds=await nav.boundingBox();
 const first=await nav.getByRole('button',{name:'Дрони',exact:true}).boundingBox();
 const last=await nav.getByRole('button',{name:'Налаштування',exact:true}).boundingBox();
 expect(bounds!.x).toBeGreaterThanOrEqual(57);
 expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(663);
 expect(first!.x).toBeGreaterThanOrEqual(45);
 expect(last!.x+last!.width).toBeLessThanOrEqual(675);
 expect(first!.y+first!.height).toBeLessThanOrEqual(340);
 await expect(nav.getByRole('button',{name:'Дрони',exact:true})).toHaveCSS('border-top-left-radius','999px');
 await nav.getByRole('button',{name:'Інструменти',exact:true}).click();
 const title=page.getByRole('heading',{name:'Інструменти',exact:true});
 expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(20);
});

test('iOS Back follows the edge gesture, cancels, and protects unsaved entries',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Навігація',exact:true});
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 async function edge(phase:string,progress=0){
  await page.evaluate(({phase,progress})=>window.dispatchEvent(new CustomEvent('fpv:ios-edge-back',{detail:{phase,progress}})),{phase,progress});
 }
 const root=page.locator('html');
 const settings=page.getByRole('heading',{name:'Налаштування',exact:true});
 await edge('finished',0.5);
 await expect(settings).toBeVisible();
 await edge('tracking',0.25);
 await expect(root).toHaveAttribute('data-ios-back-tracking','true');
 await expect.poll(()=>root.evaluate(el=>el.style.getPropertyValue('--ios-back-shift'))).toBe('25%');
 await edge('cancelled');
 await expect(root).not.toHaveAttribute('data-ios-back-tracking','true');
 await expect(settings).toBeVisible();
 await edge('tracking',0.45);
 await edge('finished',0.45);
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
 const name=page.getByLabel('Назва дрона',{exact:true});
 await name.fill('Unsaved iOS fixture');
 await edge('tracking',0.45);
 await edge('finished',0.45);
 const dialog=page.getByRole('dialog',{name:'Картку не збережено'});
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(name).toHaveValue('Unsaved iOS fixture');
});

test('iOS settings put the selection below a long label and align trailing controls',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.setViewportSize({width:320,height:620});
 await page.goto('/');
 await page.getByRole('button',{name:'Налаштування',exact:true}).click();
 const row=page.getByRole('button',{name:'Сортування за замовчуванням',exact:true});
 const title=await row.locator('strong').boundingBox();
 const value=await row.locator('.android-preference-value').boundingBox();
 const arrow=await row.locator('svg').boundingBox();
 const aboutArrow=await page.getByRole('button',{name:'Про застосунок',exact:true}).locator('svg').last().boundingBox();
 expect(value!.y).toBeGreaterThanOrEqual(title!.y+title!.height);
 expect(value!.x).toBeCloseTo(title!.x,0);
 expect(Math.abs(arrow!.x-aboutArrow!.x)).toBeLessThanOrEqual(1);
 expect(await page.getByRole('main').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
});

test('iOS paints the root canvas in the same color as the selected theme',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.goto('/');
 await expect(page.locator('html')).toHaveCSS('background-color','rgb(24, 27, 40)');
 await page.getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Тема',exact:true}).click();
 await page.getByRole('button',{name:'Світла',exact:true}).click();
 await expect(page.locator('html')).toHaveCSS('background-color','rgb(248, 247, 255)');
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(248, 247, 255)');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('data-native-canvas','light');
});
