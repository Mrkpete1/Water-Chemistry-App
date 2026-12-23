
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FLOW='RUN JETS 15 MINUTES → WAIT 30 MINUTES → RETEST';
let HISTORY = [], DAILY = [], WEEKLY = [], editing = null, logType = 'daily', page = 'home';
const uid = () => crypto.randomUUID();
function replaceFacilityHistory(records) {
 HISTORY = records.history;
 DAILY = records.daily;
 WEEKLY = records.weekly;
 if (page === 'history') renderHistory();
 if (page === 'logs') renderLogEntries(logType);
}
const notify=msg=>{$('notice').textContent=msg;setTimeout(()=>$('notice').textContent='',5000)};
function save(){appStorage.setItem('sid',sid)}
$('pool').onchange=e=>{sid=e.target.value;save();render()};
function show(id){const target=$(id);if(!target||target.tagName!=='SECTION')return;document.querySelectorAll('main > section').forEach(s=>s.classList.toggle('hidden',s.id!==id));page=id;if(id==='logs')renderLog(logType);if(id==='history')renderHistory();if(id==='manage')render();if(id==='ref')$('calciumReference').textContent=calciumReferenceText();scrollTo(0,0)}
const TEST_VIDEOS={1:{title:'Calcium Hardness',src:'videos/Calcium.mp4'},2:{title:'Total Alkalinity',src:'videos/Alkalinity.mp4'},3:{title:'pH',src:'videos/PH.mp4'},4:{title:'Bromine',src:'videos/Bromine.mp4'}};
function openVideo(i){$('videoTitle').textContent=TEST_VIDEOS[i].title;$('helpVideo').src=TEST_VIDEOS[i].src;$('videoModal').classList.remove('hidden')}
function closeVideo(e){if(e&&e.target!==$('videoModal'))return;$('helpVideo').pause();$('helpVideo').removeAttribute('src');$('helpVideo').load();$('videoModal').classList.add('hidden')}
const tips={1:['Red → clear: Metals. Add extra R-0012 first.','Purple: Magnesium interference.','Never blue: Very high CH or bad indicator.','Fades: Cold water.'],2:['Blue instead of green: High chlorine. Add extra R-0007.','Purple: Very low TA (<40 ppm).','Yellowish: Old R-0008.','Stays green: Dilute 50/50.'],3:['Purple: High chlorine. Add R-0007.','Yellow: Sample contamination.','Grey/muddy: Dirty block/cloudy water.'],4:['No pink: possible high-sanitizer bleaching. Confirm with the approved dilution or high-range test; do not add sanitizer until verified.','Dark purple: High chlorine; dilute.','Pink fades: Combined chlorine.','Orange: Bromine.'],5:['No cloud: Wrong ratio.','Slow cloud: Cold water.','Always zero: Clarifier or floc.']};
function help(i){return `<details><summary>Test Doesn't Look Right?</summary>${i===4?'<p>The supplied guide describes Chlorine (DPD) color troubleshooting; orange is identified as bromine.</p>':''}<ul>${tips[i].map(t=>'<li>'+esc(t)+'</li>').join('')}</ul><p>From the supplied Taylor troubleshooting guide. Apply reagent changes to the test sample, not the pool. Follow your kit instructions for sample size, reagent quantities and dilution calculations.</p><a href="../Taylor-Troubleshooting.pdf" target="_blank" rel="noopener">Complete guide (PDF)</a></details>`}
const quickInstructions={"1": ["Rinse the comparator tube with pool water and fill to the 25 mL mark.", "Add 20 drops of R-0010. Swirl to mix.", "Add 5 drops of R-0011L. Swirl to mix. If calcium hardness is present, the sample turns red.", "Add R-0012 one drop at a time. Count each drop and swirl until red changes to blue.", "Multiply the R-0012 drop count by 10. Record ppm calcium hardness as calcium carbonate."], "2": ["Rinse the comparator tube with pool water and fill to the 25 mL mark.", "Add 2 drops of R-0007. Swirl to mix.", "Add 5 drops of R-0008. Swirl to mix. The sample should turn green.", "Add R-0009 one drop at a time. Count each drop and swirl until green changes to red.", "Multiply the R-0009 drop count by 10 and record ppm."], "3": ["Rinse the comparator tube with pool water and fill to the 44 mL mark.", "Add 5 drops of R-0004. Cap and invert to mix.", "Match the sample to the pH color standard and record the reading. If outside the recommended range, use the treated sample for the appropriate demand test below."], "4": ["Rinse the small comparator tube with pool water and fill to the 9 mL mark.", "Add 5 drops of R-0001 and 5 drops of R-0002.", "Cap and invert to mix.", "Match the sample to the closest bromine color standard and record ppm."]};
function writtenTest(i){const adjustment='<p>Use the HydroWorx or Taylor treatment guide for the selected pool volume and product. Run jets and treadmill (if equipped) for 10–15 minutes when safe to do so, then allow up to 30 minutes before retesting. Follow the product label if it requires longer.</p>';return '<ol>'+quickInstructions[i].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'+(i===3?'<h4>pH too high? Acid demand test</h4><ol><li>Keep the treated pH sample.</li><li>Add R-0005 one drop at a time. Count, mix and compare after each drop until the desired pH is matched.</li><li>Record the total drops and consult the treatment guide.</li></ol><h4>pH too low? Base demand test</h4><ol><li>Keep the treated pH sample.</li><li>Add R-0006 one drop at a time. Count, mix and compare after each drop until the desired pH is matched.</li><li>Record the total drops and consult the treatment guide.</li></ol>'+adjustment:i===2?'<p>Correct alkalinity before pH. The 350 guide limits alkalinity decreaser to one pound per day; smaller pools may require lower limits. Follow the selected pool calculator and product label.</p>'+adjustment:i===1?adjustment:'');}
const quickTrouble={1:'Purple or unstable endpoint: repeat with fresh reagents; persistent color problems may indicate metal interference. Consult Taylor before dosing.',2:'Unexpected starting color or no endpoint: check reagent age, sanitizer interference and sample volume. Repeat before adjusting.',3:'Purple or off-scale color: high sanitizer or out-of-range pH may distort the reading. Retest when sanitizer is in range; do not dilute pH samples.',4:'No color may mean low bromine or bleaching at very high sanitizer. Repeat; for off-scale readings use 4.5 mL sample topped to 9 mL with tap water, then multiply by 2; alternatively 1.8 mL topped to 9 mL, multiply by 5. Results are approximate.'};
function quickAid(key){const i={calcium:1,ta:2,pH:3,bromine:4}[key];return i?`<details><summary>Taylor K-2005 written instructions</summary>${writtenTest(i)}<p class="muted">Rinse cells, sample below the surface, hold bottles upright and use fresh reagents.</p></details><button class="helpbtn" onclick="openVideo(${i})">▶ How to Test ${TEST_VIDEOS[i].title}</button><details><summary>Test Doesn't Look Right?</summary><p>${quickTrouble[i]}</p><a href="https://waterlinetechnologies.com/content/Taylor/704_K2005_instructions.pdf" target="_blank" rel="noopener">K-2005 instructions</a></details>`:''}
function aids(i){return `<details><summary>Taylor K-2005 written instructions</summary>${writtenTest(i)}</details><button class="helpbtn" onclick="openVideo(${i})">▶ How to Test ${TEST_VIDEOS[i].title}</button>${help(i)}`}
// V4 formulas, lookup values and densities remain in chemistry.js. Apply dose limits here.
const originalTA=ta;
ta=function(v,g,currentPH){
 const r=originalTA(v,g);
 if(r.oz!=null){
  r.calculated=r.oz;
  r.cap=3*(v<80?1.4:2.15)*(g/10000)*16;
  r.oz=Math.min(r.oz,r.cap);
  r.half=v>120;
  r.ta=true;
  r.changePPM=Math.min(v<80?90-v:(v-110)/2,30);
  r.msg=(v<80?'Raise toward 90 ppm.':'Target 110 ppm. Half-dose reduction applied before the cap.')+' Estimated TA change this treatment: '+f(r.changePPM)+' ppm. Maximum calculated change: 30 ppm per treatment.';
  if(v>120){
   r.msg+=' Acid also lowers pH. This cap does not establish a safe acid dose; the product-directed amount and applicable daily limit may be lower.';
   if(!valid(currentPH,true)){r.oz=null;r.half=false;r.msg='Enter a current pH reading before reviewing a TA-decrease amount.'}
   else if(currentPH<=7.2){r.oz=null;r.half=false;r.msg='Do not add acid: pH is already at or below 7.2. Obtain product-specific guidance to address high TA without further lowering pH.'}
  }
 }
 return r
};

const originalPH=ph;ph=function(v,g,d){const r=originalPH(v,g,d);r.half=r.oz!=null;return r};
const taCaution='';
function out(r){const ok=['IN RANGE','MINIMUM MET'].includes(r.status);return `<p class="${ok?'ok':'bad'}">${esc(r.status)}</p>${r.ta?taCaution:''}${r.half?'<div class="warning"><b>HALF DOSE ONLY</b> — ADD NOW already includes the 50% reduction and any applicable TA cap. Do not add the full calculated correction or halve ADD NOW again.</div>':''}${r.oz!=null?`<div class="muted">ADD NOW — CHOOSE ONE METHOD</div><div class="dose">${wt(r.oz)} by weight</div><p><b>${doseGrams(r.oz)}</b> · ${esc(r.product)}</p>${exactMeasureOptions(r.oz,gramsPerTspFromDensity(r.density))}`:''}<p>${esc(r.msg)}</p>${r.oz!=null&&r.calculated>r.cap?'<p class="warning"><b>Single-dose cap applied.</b> Retest and recalculate; do not automatically add the remainder.</p>':''}${r.oz!=null?`<div class="workflow">${FLOW}<br><small>Then follow any longer label-required wait before retesting or another adjustment. Keep normal circulation running. Make one adjustment at a time.</small></div><p class="muted">Weigh or measure the same dose, not both. Weight preferred; volume varies by product. Follow the exact product label.</p>`:''}`}
// Keep the existing 3–5 ppm app target. High-sanitizer safety is shared by all models.
const BROMINE_HIGH=5, BROMINE_PH_HOLD=10;
function latestDailyWater(){
 const pool=cur()?.id;if(!pool)return null;
 return DAILY.filter(r=>r.poolId===pool&&valid(r.bromine)&&valid(r.pH,true))
  .sort((a,b)=>(String(b.date)+' '+(b.time||'')).localeCompare(String(a.date)+' '+(a.time||'')))[0]||null;
}
function highSanitizerPHMessage(){return 'Bromine is above 10 ppm. High sanitizer can interfere with pH and alkalinity tests. Pause balance chemical additions, including pH adjuster and demand-test doses. Let bromine return to target, then retest with your Taylor kit.';}
function routineShockHold(){
 const last=latestDailyWater();
 if(last&&last.bromine>BROMINE_HIGH)return 'Shock postponed — bromine is '+f(last.bromine)+' ppm. Do not add shock or tablets. Reduce or pause the feeder as directed; circulate and retest bromine.';
 if(typeof treatmentWaitHold==='function'&&treatmentWaitHold())return 'Treatment follow-up is pending. Follow the label and verify reliable readings before another treatment.';
 if(typeof startupShockBlocksRoutine==='function'&&startupShockBlocksRoutine())return 'Initial shock already recorded. Follow the startup instructions; do not repeat shock.';
 if(typeof summaryCompletion==='function'&&summaryCompletion({id:'weekly-shock'})===maintenanceToday())return 'Shock already recorded today. Do not repeat a routine treatment.';
 if(!last||last.date!==maintenanceToday())return 'Test and save today’s pH and bromine before routine shock.';
 if(last.bromine<3)return 'Bromine is low. Use Daily Tests for corrective sanitizer guidance, not an additional routine shock.';
 if(last.pH<7.2||last.pH>7.8)return 'Correct and retest pH before routine shock.';
 if(typeof guideLatestNeedsCorrection==='function'&&guideLatestNeedsCorrection('weekly'))return 'Correct and retest the outstanding weekly balance readings before routine shock.';
 return '';
}
function highBromineNextStep(n){
 return n>BROMINE_PH_HOLD?'<p class="warning"><b>Wait to adjust pH.</b> '+esc(highSanitizerPHMessage())+'</p>':'';
}
// Established-system bromine correction guidance, shared by guided tests and manual logs.
function bromineGuidance(n,g,canDose,productName='SpaGuard'){
 if(!valid(n)||!Number.isFinite(g)||g<=0)return '';
 if(n>=3&&n<=5)return '<p class="ok">IN RANGE</p><p>App target: 3–5 ppm. Maintain the feeder setting. Follow any stricter facility or product requirements.</p>';
 if(n>BROMINE_HIGH){
  const fraction=(n-4)/n,gal=g*fraction;
  return '<p class="bad">HIGH — bromine above the app target</p><p><b>Do not add bromine or shock.</b> Keep the pool out of use while correcting.</p>'+highBromineNextStep(n)+'<ol><li>Confirm the reading. If it is at or beyond the test kit’s range, use the manufacturer’s approved high-range method before relying on the estimate. Do not adjust pH from a test affected by high oxidizer or recent shock.</li><li>Reduce or temporarily pause the bromine feeder according to its instructions; if very high, set the adjustable feeder to 0. Keep normal circulation running. Retest daily and before use; if still high with the feeder closed, contact Mark.</li><li>If faster correction is needed, replace some water with suitable fresh water, following the pool’s safe drain/refill limits and local discharge rules.</li></ol><details><summary>Optional: estimate a partial water exchange</summary><b>Estimated dilution to 4 ppm</b><div class="dose">'+f(gal,1)+' gallons ('+f(fraction*100,1)+'%)</div><p>Based on '+f(n)+' ppm in '+f(g)+' gallons and replacement water with zero bromine. This is the theoretical single-exchange amount, not an instruction to drain this much at once. For large exchanges, contact Mark. Make permitted staged exchanges, circulate and retest between stages; recalculate from the new reading.</p></details><p>Recheck pH, alkalinity and calcium after refilling. Restore the feeder at an appropriate setting once bromine returns to target. Reopen only after reliable readings and all applicable requirements are met.</p>';
 }
 if(typeof treatmentWaitHold==='function'&&treatmentWaitHold())return '<p class="warning"><b>Treatment follow-up pending.</b> Do not add another chemical from this reading. Follow the product label, let tests become reliable, then review your reminder.</p>';
 if(typeof startupShockBlocksRoutine==='function'&&startupShockBlocksRoutine())return '<p class="warning"><b>Do not add another shock.</b> A startup treatment is already recorded. Keep the pool out of use and follow the startup product label and approved testing procedure. Contact support if the sanitizer does not recover.</p>';
 const blocked=canDose?'':'<p class="warning">Complete the preceding water correction or obtain guidance, then retest before adding a sanitizer or oxidizer. Feeder checks can be done now.</p>';
 const low='<p class="bad">LOW — bromine below the app target</p><p><b>Keep the pool out of use until sanitizer is restored and verified.</b></p><ol><li>Confirm the reading. A zero or unexpectedly pale test can be caused by high sanitizer bleaching the DPD test. Follow the kit’s interference instructions before adding chemicals.</li><li>Check the feeder for tablets, water flow and dial setting. Replenish approved tablets or adjust the dial according to its instructions. A feeder adjustment alone may take time to restore bromine. A confirmed low reading requires prompt corrective treatment; do not use the pool until sanitizer is restored.</li><li>Correct confirmed low bromine promptly with an approved shock or direct sanitizer. Choose just <b>one</b> compatible treatment below. Never mix products or place shock or granules inside the tablet feeder.</li></ol>';
 if(!canDose)return low+blocked+'<p>After balance is confirmed: non-chlorinated shock, approved brominating granules, or compatible chlorinated shock, depending on the product and system.</p>';
 return low+
 '<div class="warning low-bromine-treatment"><h4>Choose one corrective treatment</h4><label>Which product do you have?</label><select aria-label="Corrective treatment" onchange="selectLowBromineTreatment(this)"><option value="">Select your product</option><option value="mps">Non-chlorinated shock (MPS)</option><option value="chlorine">Chlorinated shock (e.g. dichlor)</option><option value="granules">Brominating granules (direct sanitizer)</option></select>'+
 '<div data-treatment="mps" hidden><h4>Non-chlorinated shock (MPS)</h4><p>Only use this option for an established bromine system with an adequate bromide reserve. MPS is an oxidizer, not a standalone sanitizer. If the reserve is unknown, contact Mark or use an approved direct sanitizer.</p><p>Enter the product label rate for the permitted oxidation treatment.</p>'+bromineLabelCalculator(g,'oz')+'</div>'+
 '<div data-treatment="chlorine" hidden><h4>Chlorinated shock</h4><p>Use only a product approved for your equipment, application and conditions. Dichlor is a type of granulated chlorine shock. Enter the label rate for the specific product and permitted treatment.</p>'+bromineLabelCalculator(g,'oz')+'</div>'+
 '<div data-treatment="granules" hidden><h4>Brominating granules</h4><p>Use only an approved direct bromine sanitizer labeled for your installation. Enter the label rate specifically for corrective sanitation; do not substitute a shock dose.</p>'+bromineLabelCalculator(g,'tsp')+'</div></div>'+
 '<div class="workflow">FOLLOW PRODUCT LABEL<br><small>Use the label’s application and circulation directions. Check sanitizer after the specified wait using an appropriate test. After shock, defer pH testing until oxidizer interference has subsided. MPS and high sanitizer may distort some tests. Verify reliable, acceptable readings before another treatment or reopening.</small></div>';
}
function selectLowBromineTreatment(select){
 const root=select.closest('.low-bromine-treatment');
 for(const panel of root.querySelectorAll('[data-treatment]')){
  panel.hidden=panel.dataset.treatment!==select.value;
  const confirmation=panel.querySelector('.br-label-confirm');
  confirmation.checked=false;
  updateBromineLabelDose(confirmation);
 }
}
function bromineLabelCalculator(g,unit='oz',amount='',gallons=''){
 const units={oz:'oz by weight',lb:'lb by weight',g:'g by weight',tsp:'level tsp',tbsp:'level tbsp'};
 return '<div class="bromine-label-calc" data-gallons="'+g+'"><p class="muted">Enter the exact product’s applicable label rate and verified system volume. Selected pool: '+f(g)+' gallons.</p><label>Actual operating gallons (verify before entering)</label><input type="number" min="0" step="any" class="br-system-gal" oninput="resetBromineLabelConfirmation(this)"><div class="logrow"><div><label>Label dose</label><input type="number" min="0" step="any" inputmode="decimal" class="br-label-oz" value="'+amount+'" oninput="resetBromineLabelConfirmation(this)"></div><div><label>Label unit</label><select class="br-label-unit" onchange="resetBromineLabelConfirmation(this)">'+Object.entries(units).map(([k,v])=>'<option value="'+k+'"'+(k===unit?' selected':'')+'>'+v+'</option>').join('')+'</select></div><div><label>Gallons treated</label><input type="number" min="0" step="any" inputmode="decimal" class="br-label-gal" value="'+gallons+'" oninput="resetBromineLabelConfirmation(this)"></div></div><label class="check"><input type="checkbox" class="br-label-confirm" onchange="updateBromineLabelDose(this)"> I confirmed the bromine is reliably low, verified the actual operating water volume entered above, and checked this exact product’s label dose, units, intended treatment, and compatibility.</label><details><summary>Show both weight and volume (optional)</summary><label>Grams in one level teaspoon, from the exact product label</label><input type="number" min="0" step="any" inputmode="decimal" class="br-label-density" placeholder="Only if specified by product" oninput="updateBromineLabelDose(this)"><small>Leave blank if unknown; the calculator uses the label’s original unit.</small></details><div class="br-label-dose" aria-live="polite"></div></div>';
}
function resetBromineLabelConfirmation(el){
 const box=el.closest('.bromine-label-calc');box.querySelector('.br-label-confirm').checked=false;updateBromineLabelDose(el);
}
function updateBromineLabelDose(el){
 const box=el.closest('.bromine-label-calc'),read=k=>box.querySelector(k),amount=Number(read('.br-label-oz').value),rate=Number(read('.br-label-gal').value),unit=read('.br-label-unit').value,g=Number(read('.br-system-gal')?.value),target=read('.br-label-dose');
 if(!read('.br-label-confirm').checked||![amount,rate,g].every(n=>Number.isFinite(n)&&n>0)){target.innerHTML='';return;}
 const dose=amount*g/rate,units={oz:1,lb:16,g:1/28.349523125},weight=Object.hasOwn(units,unit);
 const byVolume=['tsp','tbsp'].includes(unit),flOz=byVolume?dose/(unit==='tsp'?6:2):null,gramsPerTsp=Number(read('.br-label-density')?.value);
 const result=weight?wt(dose*units[unit])+' by weight ('+doseGrams(dose*units[unit])+')':byVolume?formatDryVolume(flOz,false,Number.isFinite(gramsPerTsp)&&gramsPerTsp>0&&flOz*6*gramsPerTsp/28.349523125<1)+' by volume':'';
 const alternateMass=byVolume?flOz*6*gramsPerTsp/28.349523125:null;
 const alternative=Number.isFinite(dose)&&dose>0&&Number.isFinite(gramsPerTsp)&&gramsPerTsp>0?(weight?'<p><b>OR MEASURE: '+shockDryVolume(dose*units[unit],gramsPerTsp)+' by volume</b></p>':byVolume&&Number.isFinite(alternateMass)&&alternateMass>0?'<p><b>OR WEIGH: '+wt(alternateMass)+' by weight ('+doseGrams(alternateMass)+')</b></p>':''):'';
 target.innerHTML=Number.isFinite(dose)&&dose>0&&result?'<p class="muted">LABEL-SCALED AMOUNT</p><div class="dose">'+result+'</div>'+alternative+(alternative?'<p class="muted">Choose one method, not both. Alternative based on the product-label equivalence entered.</p>':'')+'<p>Use this treatment only as labeled. Verify the sanitizer response before any further dose.</p>':'<p class="bad">Check label units and rate.</p>';
}
function manualBromineChanged(){
 const p=value('log_pH'),b=value('log_bromine');$('logBromineGuidance').innerHTML=valid(b)?bromineGuidance(b,cur().g,valid(p,true)&&p>=7.2&&p<=7.8):'';
}
const bromineWarning='';
const labels=['Calcium Hardness','Total Alkalinity','pH','Bromine'],ranges=[null,'80–120 ppm','7.2–7.8','3–5 ppm · aim 4'];
// Accessible test-specific controls; the number input remains the source of truth for all existing save handlers.
function smartReading(id,key,callback=''){
 const change=callback?` ${callback}`:'';
 const attr=`oninput="syncReading('${id}');${change}"`;
 const input=`<input id="${id}" type="number" min="0" ${key==='pH'?'max="14"':''} step="any" inputmode="decimal" ${attr} aria-label="Enter ${key} reading directly">`;
 if(key==='pH')return `<div class="smart-reading">${input}<label for="${id}_slider">Adjust pH</label><input id="${id}_slider" type="range" min="6.8" max="8.4" step="0.1" value="7.4" oninput="setReading('${id}',this.value)"><small>Use the slider or type the exact test result.</small></div>`;
 if(key==='bromine')return `<div class="smart-reading">${input}<div role="group" aria-label="Taylor bromine comparator markings" class="reading-options">${[0,1,2,4,6,10].map(v=>`<button type="button" class="secondary" onclick="setReading('${id}',${v})">${v}</button>`).join('')}</div><small>Choose a marked comparator value or type a reading. Do not estimate between color blocks unless your kit supports it.</small></div>`;
 if(key==='ta'||key==='calcium')return `<div class="smart-reading">${input}<div class="reading-options"><button type="button" class="secondary" onclick="stepReading('${id}',-10)">− 10</button><button type="button" class="secondary" onclick="stepReading('${id}',10)">+ 10</button></div><small>ppm · adjust in 10 ppm increments, or enter a number directly.</small></div>`;
 return input;
}
function setReading(id,v){const el=$(id);if(!el)return;el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));}
function stepReading(id,delta){const el=$(id);if(!el)return;setReading(id,Math.max(0,(Number(el.value)||0)+delta));}
function syncReading(id){const el=$(id),slider=$(id+'_slider');if(slider&&el?.value!==''&&Number.isFinite(Number(el.value)))slider.value=String(Math.min(8.4,Math.max(6.8,Number(el.value))));}
function numeric(id,label,oninput=''){return `<label for="${id}">${label}</label>${smartReading(id,['taPH','rp'].includes(id)?'pH':id==='v1'?'calcium':id==='v2'?'ta':id==='v3'?'pH':id==='v4'?'bromine':'other',oninput)}`}
function demandSelect(id,callback){return `<label for="${id}" id="${id}Label">Taylor demand drops</label><select id="${id}" onchange="${callback}"><option value="0">Select 1–5 drops</option>${[1,2,3,4,5].map(i=>`<option>${i}</option>`).join('')}</select><p class="muted">If demand exceeds 5 drops, do not extrapolate this lookup. Follow kit instructions and retest in stages.</p>`}
function product(id,callback){return `<input type="hidden" id="${id}" value="SpaGuard">`}
function value(id){const s=$(id).value;if(s==='')return null;const v=Number(s);return Number.isFinite(v)&&v>=0?v:NaN}
function valid(v,isPH=false){return v!==null&&Number.isFinite(v)&&v>=0&&(!isPH||v<=14)}
function fresh(){if(!cur()){show('home');notify('Select a facility pool first.');return}show('fresh');$('steps').innerHTML=labels.map((n,j)=>{const i=j+1;return `<div id="s${i}" class="${i>1?'hidden':''}"><div class="card"><h3>${i}. ${n}</h3><p>${j===0?calciumRange():ranges[j]}</p>${aids(i)}${i===3?'<p class="warning"><strong>Balance alkalinity first.</strong> pH can change while alkalinity is being adjusted. Once alkalinity is in range, test the pH again before adding any pH adjuster.</p>':''}${numeric('v'+i,'Your test result','upd()')}${i===2?'<div id="taPHWrap" class="hidden">'+numeric('taPH','Current pH — needed before decreasing TA','upd()')+'</div>':''}${i===3?'<div id="demand" class="hidden">'+demandSelect('drops','upd()')+'</div>':''}${i===4?product('prod','upd()')+bromineWarning:''}<div id="r${i}" aria-live="polite"></div></div></div>`}).join('')}
function setDemand(p,wrap,id){const needed=valid(p,true)&&(p<7.2||p>7.8),direction=p<7.2?'BASE-demand (R-0006)':'ACID-demand (R-0005)';$(wrap).classList.toggle('hidden',!needed);if($(id).dataset.direction!==direction||!needed)$(id).value='0';$(id).dataset.direction=direction;$(id+'Label').textContent='Run Taylor '+direction+' test: drops to endpoint'}
function upd(){const g=cur().g,v=[1,2,3,4].map(i=>value('v'+i));setDemand(v[2],'demand','drops');$('taPHWrap').classList.toggle('hidden',!(valid(v[1])&&v[1]>120));let gate=true;for(let i=1;i<=4;i++){$('s'+i).classList.toggle('hidden',!gate);if(!gate){$('v'+i).value='';$('r'+i).innerHTML='';continue}const n=v[i-1];if(n===null){$('r'+i).innerHTML='';gate=false;continue}if(!valid(n,i===3)){$('r'+i).textContent='Enter a valid nonnegative reading'+(i===3?' (pH 0–14).':'.');gate=false;continue}const r=i===1?ca(n,g):i===2?ta(n,g,value('taPH')):i===3?ph(n,g,+$('drops').value):br(n,g,$('prod').value);$('r'+i).innerHTML=i===4?bromineGuidance(n,g,true,$('prod').value):out(r);gate=['IN RANGE','MINIMUM MET'].includes(r.status)}}
function routine(){if(!cur()){show('home');notify('Select a facility pool first.');return}show('routine');$('routineForm').innerHTML=labels.map((n,j)=>`${numeric(['rc','rt','rp','rb'][j],n+' — '+(j===0?calciumRange():ranges[j]),'routineChanged()')}${aids(j+1)}${j===2?'<div id="routineDemand" class="hidden">'+demandSelect('rd','calcRoutine()')+'</div>':''}`).join('')+product('rprod','calcRoutine()')+bromineWarning+'<label for="rnote">Notes</label><textarea id="rnote"></textarea><button onclick="calcRoutine()">Review Results</button><button class="secondary" onclick="saveRoutine()">Save Test to History</button><div id="rr" aria-live="polite"></div>'}
function routineChanged(){const b=value('rb');setDemand(value('rp'),'routineDemand','rd');if(!valid(b)||b>BROMINE_HIGH){$('routineDemand').classList.add('hidden');$('rd').value='0';}$('rr').innerHTML=valid(b)&&b>BROMINE_PH_HOLD?'<p class="warning">'+esc(highSanitizerPHMessage())+'</p>':''}
function routineResults(){const ids=['rc','rt','rp','rb'],g=cur().g;let a=[];for(let i=0;i<4;i++){const v=value(ids[i]);if(v===null)continue;if(!valid(v,i===2)){alert('Enter valid nonnegative readings; pH must be 0–14.');return null}a.push([labels[i],i<2&&((valid(value('rb'))?value('rb'):latestDailyWater()?.bromine)>BROMINE_HIGH)?R('VERIFY FIRST',null,'None',0,'Correct elevated bromine first and retest before balancing water.'):i===0?ca(v,g):i===1?ta(v,g,value('rp')):i===2?(!valid(value('rb'))||value('rb')>BROMINE_HIGH?R('VERIFY FIRST',null,'None',0,valid(value('rb'))?(value('rb')>BROMINE_PH_HOLD?highSanitizerPHMessage():'Correct elevated bromine first, then retest pH.'):'Enter a current bromine result before making a pH adjustment.'):ph(v,g,+$('rd').value)):br(v,g,$('rprod').value)])}return a}
function calcRoutine(){const a=routineResults();if(!a)return;const corrections=a.filter(([,r])=>!['IN RANGE','MINIMUM MET'].includes(r.status));$('rr').innerHTML=`<h3>${!a.length?'Enter at least one reading.':corrections.length?corrections.length+' reading(s) need attention.':'All entered readings meet targets.'}</h3><p>${a.length}/4 readings entered. ${a.length<4?'Untested values have not been assessed.':''}</p>${corrections.length?'<p>Make one adjustment at a time in Calcium → TA → pH → Bromine order. Retest before the next correction.</p>':''}`+corrections.map(([n,r])=>`<hr><h3>${n}</h3>${n==='Bromine'?bromineGuidance(value('rb'),cur().g,valid(value('rp'),true)&&value('rp')>=7.2&&value('rp')<=7.8&&!corrections.some(([k])=>k!=='Bromine'),$('rprod').value):out(r)}`).join('')}
async function saveRoutine(){const a=routineResults();if(!a||!a.length)return alert('Enter at least one valid reading.');let readings={};['rc','rt','rp','rb'].forEach((id,i)=>{if($(id).value!=='')readings[['Calcium','TA','pH','Bromine'][i]]=$(id).value});const r={id:uid(),poolId:cur().id,pool:cur().n,gallons:cur().g,date:new Date().toISOString(),mode:'Routine Test',readings,results:a,note:$('rnote').value};if (await window.facilityLogs.append('history', r)) notify(window.localMode ? 'Water test saved on this device.' : 'Water test saved to shared history.')}
function localDT(){const d=new Date(),z=n=>String(n).padStart(2,'0');return{date:`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`,time:`${z(d.getHours())}:${z(d.getMinutes())}`}}
const fields={daily:[['bromine','Bromine (ppm)'],['pH','pH'],['temp','Temperature (°F)']],weekly:[['calcium','Calcium Hardness (ppm)'],['ta','Total Alkalinity (ppm)']]};
function renderDaily(){renderLog('daily')}function renderWeekly(){renderLog('weekly')}
function openQuickTest(type){if(!cur()){notify('Select a pool first.');return;}logType=type;if(typeof startGuideTask==='function')startGuideTask(type,'logs');else{show('logs');$('pastReading').open=true;}}

function renderLog(type){const entry=$('logTodayEntry');if(entry){entry.disabled=!cur();entry.textContent=type==='daily'?'Enter today’s pH & bromine':'Enter today’s calcium & alkalinity';entry.onclick=()=>startGuideTask(type,'logs');}if(!cur()){$('logForm').innerHTML='<p>Select a facility pool on Home before recording readings.</p>';$('logEntries').innerHTML='';return}logType=type;const d=localDT();$('logForm').innerHTML=`<div id="logEntryCard" class="card"><h3>${type==='daily'?'Daily':'Weekly'} Log · ${esc(cur().n)}</h3><p id="logLastReading"></p><div class="logrow"><div><label for="logDate">Date</label><input id="logDate" type="date" value="${d.date}"></div><div><label for="logTime">Time</label><input id="logTime" type="time" value="${d.time}"></div></div>${fields[type].map(([key,label])=>`<label for="log_${key}">${label}${key === 'calcium' ? ' — '+calciumRange() : key==='ta'?' — '+ranges[1]:key==='pH'?' — '+ranges[2]:key==='bromine'?' — '+ranges[3]:''}${key === 'temp' ? ' (optional)' : ''}</label>${smartReading('log_'+key,key,type==='daily'&&['pH','bromine'].includes(key)?'manualBromineChanged()':'')}${key==='bromine'?'<div id="logBromineGuidance" class="guide-result" aria-live="polite"></div>':''}${quickAid(key)}`).join('')}<label for="logInitials">Initials</label><input id="logInitials" maxlength="12"><label for="logNotes">Notes</label><textarea id="logNotes"></textarea><p id="logError" class="bad" role="alert"></p><button onclick="saveLog()">Save ${type==='daily'?'Daily':'Weekly'} Reading</button></div>`;renderLogEntries(type)}
function renderLogEntries(type) {
 if (!cur() || !$('logLastReading')) return;
 const data = (type === 'daily' ? DAILY : WEEKLY).filter(x => x.poolId === cur().id);
 $('logLastReading').textContent = data.length ?
  'Last reading: ' + data[0].date + ' ' + data[0].time : 'No readings for this pool yet.';
 $('logEntries').innerHTML=`<div class="card"><h3>Recent ${type==='daily'?'Daily':'Weekly'} Readings</h3>${data.length?data.slice(0,30).map(x=>`<div class="entry"><b>${esc(x.date)} ${esc(x.time)}</b><p>${fields[type].filter(([k]) => x[k] != null).map(([k,l])=>esc(l)+': '+esc(x[k])).join(' · ')}</p><p>Initials: ${esc(x.initials)}<br>${esc(x.notes)}</p></div>`).join(''):'<p>No readings saved.</p>'}<button class="secondary" onclick="exportLog('${type}')">Export Selected Pool CSV</button><p>Deleted pool records remain available in History → All pools.</p></div>`}
async function saveLog() {
 const pool = cur();
 const form = $('logEntryCard');
 if (!pool || !form) return;
 const type = logType;
 const error = $('logError');
 error.textContent = '';
 form.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
 const showFieldError = (input, message) => {
  error.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
 };
 const date = $('logDate').value;
 const time = $('logTime').value;
 const initials = $('logInitials').value.trim();
 if (!date) return showFieldError($('logDate'), 'Enter the reading date.');
 if (!time) return showFieldError($('logTime'), 'Enter the reading time.');
 if (!initials) return showFieldError($('logInitials'), 'Enter your initials.');
 const r = {id:uid(), poolId:pool.id, pool:pool.n, gallons:pool.g, date, time, initials, notes:$('logNotes').value};
 for (const [key, label] of fields[type]) {
  const input = $('log_' + key);
  if (input.validity.badInput) return showFieldError(input, 'Enter ' + label + ' as a number.');
  const reading = value(input.id);
  if (reading === null && key === 'temp') continue;
  if (reading === null) return showFieldError(input, 'Enter ' + label + '.');
  if (!valid(reading, key === 'pH')) {
   return showFieldError(input, key === 'pH' ? 'Enter a pH from 0 to 14.' : label + ' must be zero or higher.');
  }
  r[key] = reading;
 }
 if(type==='daily'&&r.bromine>BROMINE_PH_HOLD)r.notes=[r.notes,'pH recorded for reference only; verify after elevated bromine resolves.'].filter(Boolean).join(' ');
 const controls = [...form.querySelectorAll('input,textarea,button')];
 controls.forEach(control => control.disabled = true);
 try {
  if (await window.facilityLogs.append(type, r)) {
   if (page === 'logs' && $('logEntryCard') === form) { renderLog(type); if($('pastReading'))$('pastReading').open=false; }
   notify(window.localMode ? 'Reading saved on this device.' : 'Reading saved to shared history.');
  }
 } finally {
  controls.forEach(control => control.disabled = false);
 }
}
function records(){return [...HISTORY,...DAILY.map(x=>({...x,mode:'Daily Log',readings:{Bromine:x.bromine,pH:x.pH,...(x.temp == null ? {} : { Temperature:x.temp })},note:x.notes})),...WEEKLY.map(x=>({...x,mode:'Weekly Log',readings:{TA:x.ta,Calcium:x.calcium},note:x.notes}))].sort((a,b)=>(b.date+' '+(b.time||'')).localeCompare(a.date+' '+(a.time||'')))}
function scopedRecords(){return records().filter(x=>$('historyScope').value==='all'||x.poolId===cur()?.id)}
function renderHistory(){const data=scopedRecords();$('historyList').innerHTML=data.length?data.map(x=>`<div class="entry"><b>${esc(x.pool)}</b> · ${f(x.gallons)} GAL${all().some(p=>p.id===x.poolId)?'':' · DELETED / LEGACY POOL'}<p>${esc(x.date)} ${esc(x.time||'')} · ${esc(x.mode)}</p><p>${Object.entries(x.readings||{}).map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')}</p><p>${x.initials?'Initials: '+esc(x.initials)+'<br>':''}${esc(x.note||'')}</p></div>`).join(''):'<p>No saved records in this scope.</p>'}
function csvCell(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function downloadCSV(rows,name){const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportLog(type){const data=(type==='daily'?DAILY:WEEKLY).filter(x=>x.poolId===cur()?.id);downloadCSV([['Date','Time','Pool ID','Pool','Gallons',...fields[type].map(x=>x[1]),'Initials','Notes'],...data.map(x=>[x.date,x.time,x.poolId,x.pool,x.gallons,...fields[type].map(([k])=>x[k]),x.initials,x.notes])],type+'-water-chemistry-log.csv')}
function exportHistory(){downloadCSV([['Date','Time','Mode','Pool ID','Pool','Gallons','Calcium','TA','pH','Bromine','Temperature','Initials','Notes'],...scopedRecords().map(x=>[x.date,x.time,x.mode,x.poolId,x.pool,x.gallons,x.readings?.Calcium,x.readings?.TA,x.readings?.pH,x.readings?.Bromine,x.readings?.Temperature,x.initials,x.note])],'water-chemistry-history.csv')}
// Initialize after all declarations, including log field definitions.
$('ref').insertAdjacentHTML('beforeend',`<div class="card"><h3>Routine balance dosing procedure (not shock)</h3><div class="workflow">${FLOW}</div><p>TA increase or decrease: maximum calculated change of 30 ppm per treatment for every pool. High TA: apply half the calculated correction first, then cap the resulting change at 30 ppm. A current pH reading above 7.2 is required to display a TA-decrease amount; this check alone does not prove that the dose is safe. Product-label restrictions and applicable daily limits take precedence. pH correction: half the Taylor demand dose. ADD NOW includes reductions and caps.</p>${taCaution}${bromineWarning}</div><div class="card"><h3>Complete Taylor Test Kit Troubleshooting Guide</h3><a href="../Taylor-Troubleshooting.pdf" target="_blank" rel="noopener">Open original complete guide (PDF)</a>${[2,1,3,4,5].map(i=>'<h4>'+({1:'Calcium Hardness',2:'Total Alkalinity',3:'pH',4:'Chlorine (DPD)',5:'CYA'}[i])+'</h4><ul>'+tips[i].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>').join('')}</div>`);

render();show('home');
