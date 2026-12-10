import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,statSync} from 'node:fs';

test('bundled preset illustrations are small local WebP files',()=>{
 const dir=new URL('../src/preset-art/',import.meta.url);
 const files=readdirSync(dir);
 assert.ok(files.length>0&&files.every(file=>file.endsWith('.webp')));
 const sizes=files.map(file=>statSync(new URL(file,dir)).size);
 assert.ok(sizes.every(size=>size<=10*1024));
 assert.ok(sizes.reduce((total,size)=>total+size,0)<=32*1024);
});
