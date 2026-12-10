import {expect,test} from '@playwright/test';

test('iOS gets the mobile workspace, local records and no Android updater',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}});
 });
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Навігація',exact:true});
 await expect(nav).toBeVisible();
 await expect(page.getByRole('button',{name:'Демо',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
 await page.getByLabel('Назва дрона',{exact:true}).fill('iOS fixture');
 await page.getByRole('button',{name:'Створити дрон',exact:true}).click();
 await expect(page.getByRole('heading',{name:'iOS fixture',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:/^iOS fixture Власна збірка/})).toBeVisible();
 await nav.getByRole('button',{name:'Налаштування'}).click();
 await expect(page.getByText('Оновлення',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Дані та резервні копії'})).toBeVisible();
 await nav.getByRole('button',{name:'Інструменти'}).click();
 await expect(page.getByRole('button',{name:'Погода для польотів'})).toBeVisible();
});

test('iOS channel form and stepper fit a narrow viewport without sideways scrolling',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 await page.setViewportSize({width:320,height:620});
 await page.goto('/');
 await page.getByRole('button',{name:'Інструменти',exact:true}).click();
 await page.getByRole('button',{name:'Розподіл відеоканалів',exact:true}).click();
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
