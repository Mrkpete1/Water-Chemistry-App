const DEFAULT_P=PRESET_CATALOG.map(p=>({...p}));
let P=appStorage.getItem('standardPoolsV52')===null?DEFAULT_P.map(x=>({...x})):readStore('standardPoolsV52');
let C=readStore("pools").map(x=>({...x,n:String(x.n).toUpperCase(),facility:String(x.facility||'').toUpperCase()})),sid=appStorage.getItem("sid")||"";
// Standalone sessions always start with an explicit pool selection. Keep all saved pools and records.
if(window.localMode) sid='';
else if(!appStorage.getItem('blankPoolV533')){sid='';appStorage.removeItem('sid');appStorage.setItem('blankPoolV533','1')}
P.forEach(x=>x.n=x.n.toUpperCase());
const den={ca:.471,bi:.626,acid:.745,soda:.547,spa:.65,hth:.66},soda=[0,.51,1.03,1.54,2.05,2.56],acid=[0,1.23,2.46,3.70,4.93,6.16];
const all=()=>sortedPools([...P,...C]),cur=()=>sid?all().find(x=>x.id===sid)||null:null,f=(x,d=2)=>Number(x).toLocaleString(undefined,{maximumFractionDigits:d});
function doseNumber(n){return f(Math.floor((n+1e-10)*1000)/1000,3)}
function wt(oz){if(oz>0&&oz<.001)return '<0.001 oz — use a suitable precision scale';if(oz>=16){let l=Math.floor(oz/16);return `${l} lb ${doseNumber(oz-l*16)} oz`}return `${doseNumber(oz)} oz`}
// Dry-volume measurements use US fluid ounces at 1 fl oz and above.
// 1 US fl oz = 2 tbsp = 6 tsp. The product density/weight dose is unchanged.
function formatDryVolume(flOz,approximate=true){
 if(!Number.isFinite(flOz)||flOz<=0)return 'Volume unavailable — measure by weight';
 const prefix=approximate?'≈ ':'';
 if(flOz>=1-1e-10)return `${prefix}${doseNumber(flOz)} US fl oz`;
 if(flOz>=.5-1e-10)return `${prefix}${doseNumber(flOz*2)} level tbsp`;
 return `${prefix}${doseNumber(flOz*6)} level tsp`;
}
function vol(oz,d){return formatDryVolume(oz/(2*d));}
// For shock, retain the prior approximate 5 g/level teaspoon conversion only
// where the exact product supports it. The optional label value takes precedence.
function shockDryVolume(oz,gramsPerTsp=5){return formatDryVolume(oz*28.349523125/(6*gramsPerTsp));}
function shockVolumeChoice(oz,gramsPerTsp=5,confirmed=false){
 return '<p><b>OR MEASURE: '+shockDryVolume(oz,gramsPerTsp)+' by volume</b></p><p class="muted">'+(confirmed?'Based on the entered product-label conversion of '+f(gramsPerTsp,3)+' g per level teaspoon.':'Volume estimate assumes 5 g per level teaspoon; measure only if the exact product matches this conversion.')+' Otherwise weigh or follow the product’s own measuring directions. Choose one method, not both.</p>';
}
function R(status,oz,product,density,msg){return{status,oz,product,density,msg}}
// Ideal range specified by the app owner: identical for every pool/model.
const CALCIUM_TARGET=Object.freeze({min:200,max:300});
function calciumTarget(){return CALCIUM_TARGET}
function calciumRange(){const t=calciumTarget();return `Ideal range ${t.min}–${t.max} ppm`}
function calciumReferenceText(){return cur()?`${cur().n}: ${calciumRange()}`:`${calciumRange()} for all pools.`}
function ca(v,g){const t=calciumTarget();if(v>t.max)return R("HIGH",null,"None",0,`${calciumRange()}. Do not add calcium increaser. Review source water and the pool manual before correcting high hardness; retest.`);if(v>=t.min)return R("IN RANGE",null,"None",0,`${calciumRange()}. No calcium increaser needed. Continue.`);return R("LOW",((t.min-v)/10)*1.2*(g/10000)*16,"Calcium Chloride 77%",den.ca,`${calciumRange()}. Raise toward ${t.min} ppm with circulation running, then RETEST calcium.`)}
function ta(v,g){if(v<80)return R("LOW",((90-v)/10)*1.4*(g/10000)*16,"Sodium Bicarbonate",den.bi,"Raise toward 90 ppm. Add in portions, circulate 30–60 min, then RETEST.");if(v>120)return R("HIGH",.5*((v-110)/10)*2.15*(g/10000)*16,"Sodium Bisulfate (Dry Acid)",den.acid,"This is HALF the calculated correction. Retest before calculating another dose.");return R("IN RANGE",null,"None",0,"No adjustment. Continue.")}
function ph(v,g,d){if(v>=7.2&&v<=7.8)return R("IN RANGE",null,"None",0,"No adjustment. Continue.");let low=v<7.2;if(!d)return R(low?"LOW":"HIGH",null,low?"Soda Ash":"Dry Acid",low?den.soda:den.acid,`Run Taylor ${low?"BASE-demand (R-0006)":"ACID-demand (R-0005)"} test and enter 1–5 drops.`);return R(low?"LOW":"HIGH",.5*(low?soda[d]:acid[d])*(g/1000),low?"Soda Ash":"Dry Acid",low?den.soda:den.acid,"ADD NOW is half the Taylor-calculated dose. Retest pH before another dose.")}
function br(v,g,p){if(v<3)return R("LOW",null,"Label-approved sanitizer or oxidizer",0,"Check feeder and follow product-specific bromine correction guidance.");if(v>5)return R("HIGH",null,"None",0,"Do not add bromine or shock. Allow level to fall; dilute if needed.");return R("IN RANGE",null,"None",0,"No sanitizer adjustment needed.")}
