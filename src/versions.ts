import {t} from './i18n.ts';
function version(value:string){
 const match=/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(value);
 return match?{numbers:match.slice(1,4).map(Number),pre:match[4]?.split('.')??[]}:null;
}
export function compareVersions(a:string,b:string){
 const x=version(a),y=version(b);if(!x||!y)throw new Error(t('Невідома версія'));
 for(let i=0;i<3;i++)if(x.numbers[i]!==y.numbers[i])return x.numbers[i]-y.numbers[i];
 if(!x.pre.length||!y.pre.length)return Number(!x.pre.length)-Number(!y.pre.length);
 for(let i=0;i<Math.max(x.pre.length,y.pre.length);i++){
  const left=x.pre[i],right=y.pre[i];if(left===right)continue;
  if(left===undefined)return -1;if(right===undefined)return 1;
  const numericLeft=/^\d+$/.test(left),numericRight=/^\d+$/.test(right);
  if(numericLeft&&numericRight)return Number(left)-Number(right);
  if(numericLeft!==numericRight)return numericLeft?-1:1;
  return left<right?-1:1;
 }
 return 0;
}
