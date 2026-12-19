// Brand-independent proportional label dosing. No universal shock ppm target is assumed.
const SHOCK_TYPES={mps:'Non-chlorine shock — potassium monopersulfate (MPS)',calhypo:'Chlorinated shock — calcium hypochlorite',dichlor:'Chlorinated shock — sodium dichlor',liquid:'Chlorinated shock — liquid sodium hypochlorite'};
const SHOCK_UNITS={oz:'oz by weight',g:'g by weight',lb:'lb by weight',floz:'US fl oz',ml:'mL',bag:'bags'};
const GRAMS_PER_WEIGHT_UNIT = { g: 1, oz: 28.349523125, lb: 453.59237 };
let simpleShockFromGuide=false;
let shockMode='weekly',shockPool=null,shockCalculated=null,shockRecorded=false,freshPool=null,freshShockRecorded=false,freshSaving=false,shockSaving=false,freshLoggedShock=null,freshCompletedId=null;
let shockProfiles=readStore('shockProfilesV53');
const OLD_SHOCK_WAIT='Run jets 15 minutes, wait another 30 minutes, then retest. Follow any longer label interval.';
const SHOCK_WAIT='Follow the product label for circulation, treatment time and re-entry. Defer pH testing.';
const SHOCK_FOLLOWUP='After chlorinated shock, you may check chlorine or bromine after the label-directed circulation and wait using the appropriate test method and range. Very high sanitizer can bleach some tests and give a falsely low reading; MPS can also interfere with certain sanitizer tests. Do not test or adjust pH immediately after shock: elevated oxidizer can distort the pH indicator. Keep the pool closed until label re-entry conditions and reliable, acceptable sanitizer and pH readings are confirmed.';
const check=(id,text,action='invalidateShock()')=>`<label class="check"><input id="${id}" type="checkbox" onchange="${action}"> ${text}</label>`;
function shockScale(amount,labelGallons,poolGallons){if(![amount,labelGallons,poolGallons].every(x=>Number.isFinite(x)&&x>0))throw new Error('Enter positive, finite label amounts and gallon volumes.');const dose=amount*poolGallons/labelGallons;if(!Number.isFinite(dose)||dose<=0)throw new Error('Dose is outside the supported range.');return dose}
function measuredShockDose(profile, poolGallons) {
 const scaled = shockScale(profile.amount, profile.gallons, poolGallons);
 if (profile.unit !== 'bag') {
  if (GRAMS_PER_WEIGHT_UNIT[profile.unit]) return { dose: scaled * GRAMS_PER_WEIGHT_UNIT[profile.unit] / GRAMS_PER_WEIGHT_UNIT.oz, doseUnit: 'oz' };
  return { dose: scaled, doseUnit: profile.unit };
 }
 const gramsPerBag = profile.bagWeight * GRAMS_PER_WEIGHT_UNIT[profile.bagWeightUnit];
 if (!Number.isFinite(gramsPerBag) || gramsPerBag <= 0) {
  throw new Error('Enter the net weight printed on one bag and select its weight unit.');
 }
 return { dose: scaled * gramsPerBag / GRAMS_PER_WEIGHT_UNIT.oz, doseUnit: 'oz' };
}
function freshBalanced(){return freshPool===cur()?.id&&$('v1')&&valid(value('v1'))&&value('v1')>=calciumTarget().min&&value('v1')<=calciumTarget().max&&valid(value('v2'))&&value('v2')>=80&&value('v2')<=120&&valid(value('v3'),true)&&value('v3')>=7.2&&value('v3')<=7.8}
function startupDate(record){
 const date=String(record?.date||'');if(!date.includes('T'))return date;
 const d=new Date(date);if(!Number.isFinite(+d))return '';
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function currentStartupHistory(){
 const rows=window.localMode?readStore('history'):HISTORY;
 return freshLoggedShock&&!rows.some(r=>r.id===freshLoggedShock.id)?[freshLoggedShock,...rows]:rows;
}
function latestStartupShock(){
 const pool=cur()?.id;if(!pool)return null;
 return currentStartupHistory().filter(r=>r.poolId===pool&&r.mode==='Fresh Fill Shock').sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0]||null;
}
function pendingStartupShock(){
 const shock=latestStartupShock();
 if(!shock||shock.id===freshCompletedId||currentStartupHistory().some(r=>r.poolId===shock.poolId&&r.mode==='Fresh Fill Complete'&&r.startupShockId===shock.id))return null;
 return shock.startupBalance||startupDate(shock)===maintenanceToday()?shock:null;
}
function startupShockBlocksRoutine(){
 const shock=latestStartupShock();
 return !!(pendingStartupShock()||(shock&&startupDate(shock)===maintenanceToday()));
}
function showStartupRetest(){
 $('initialShockButton').hidden=true;
 $('startupStatus').textContent='Initial shock recorded. Follow the label wait and approved startup testing instructions before testing below. Do not add a second shock.';
 $('freshRetest').classList.remove('hidden');
}
function shockStartupBlock(){
 show('home');notify('Startup shock is already recorded. Do not add another routine shock.');
}
// Same label-rate math and history record as the advanced screen, without duplicate test inputs.
function simpleShockDose(g){return shockScale(16,10000,g);}
function theoreticalChlorineIncrease(oz,availablePercent,g){return oz*28.349523125*1000*(availablePercent/100)/(g*3.785411784);}
function shockDoseContext(dose,g){
 return '<details><summary>What does this amount mean?</summary><p>This is the exact scaled label-rate amount, not a guarantee of 10 ppm chlorine or any measured sanitizer residual. For example, if this product contains 56% available chlorine, the calculated zero-demand increase is about '+f(theoreticalChlorineIncrease(dose,56,g),2)+' ppm as chlorine. Actual readings vary with water demand, bromide and test interference. Do not add more merely to reach this estimate; use the label and approved test method.</p></details>';
}
function showRoutineShockHold(message){
 shockCalculated=null;shockRecorded=false;show('shock');
 $('shockForm').innerHTML='<div class="card"><h3>Shock on hold</h3><p class="warning">'+esc(message)+'</p><button onclick="startGuideTask(\'daily\')">Open Daily Tests</button><button class="secondary" onclick="show(\'home\')">Return home</button></div>';
}
function openSimpleShock(fromGuide=false){
 if(startupShockBlocksRoutine())return shockStartupBlock();
 if(!cur()){show('home');return notify('Select a facility pool first.');}
 const hold=routineShockHold();if(hold)return showRoutineShockHold(hold);
 shockMode='weekly';shockPool=cur().id;shockRecorded=false;simpleShockFromGuide=fromGuide;
 const g=cur().g,dose=simpleShockDose(g);
 const recent=DAILY.filter(r=>r.poolId===cur().id&&r.date===maintenanceToday()&&valid(r.pH,true)&&valid(r.bromine)).sort((a,b)=>String(b.time||'').localeCompare(String(a.time||'')))[0];
 const needsCorrection=guideLatestNeedsCorrection('daily')||guideLatestNeedsCorrection('weekly');
 shockCalculated=needsCorrection?null:{type:'dichlor',name:'Dichlor shock (confirmed label rate)',amount:16,gallons:10000,unit:'oz',wait:SHOCK_WAIT,reentry:'Follow label and facility re-entry requirements.',mode:'weekly',dose,doseUnit:'oz',poolId:cur().id,pool:cur().n,poolGallons:g,...(recent?{ph:recent.pH}:{})};
 show('shock');
 $('shockForm').innerHTML='<div class="card"><h3>'+esc(typeof residentialShockCaption==='function'&&cleaningEquipment().residential?residentialShockCaption():'Weekly shock')+' · '+esc(cur().n)+'</h3><p>Shock helps remove waste from the water. Do this after the last use of the day, when due.</p><h4>Recommended product: dichlor shock, where approved</h4><p>For a compatible product labeled <b>1 lb per 10,000 gallons</b>:</p><div class="dose">'+wt(dose)+' by weight</div><p><b>'+f(dose*28.349523125,1)+' g</b> · '+f(g)+' gallons</p>'+shockVolumeChoice(dose)+shockDoseContext(dose,g)+'<p class="muted">If your approved product’s label uses a different amount, use the product-specific calculator below. Dichlor adds stabilizer and is not appropriate where spa, therapy-pool or facility requirements prohibit it.</p>'+
 (needsCorrection?'<p class="warning">Correct the outstanding water chemistry readings before adding shock.</p><button onclick="show(\'home\')">Return to maintenance</button>':'<ol><li>Finish your normal water tests and any corrections before shocking; do not add if bromine is high.</li><li>Make sure everyone is out of the pool. Measure the approved dose and add it following the product label with circulation as directed. Never add shock to the bromine feeder.</li><li>Keep the pool closed for the required wait. Do not immediately retest pH. Confirm reliable, acceptable sanitizer and pH readings before reopening.</li></ol>'+check('shockApplied','I have added this amount of approved dichlor, verified the label rate and followed the treatment instructions.','')+'<input id="shockInitials" type="hidden" value="'+esc(appStorage.getItem('guideInitials')||'Operator')+'"><button id="recordShock" onclick="recordShock()">Save shock'+(fromGuide?' &amp; finish maintenance':' treatment')+'</button>')+
 '<details><summary>Different product or label rate?</summary><p>Use the product-specific calculator for a different rate or an approved alternative when dichlor is not permitted.</p><button class="secondary" onclick="openShock(\'weekly\',true,'+fromGuide+')">Product-specific calculator</button></details><button class="secondary" onclick="show(\'home\')">Return to Home</button></div>';
}
function openShock(mode='weekly',advanced=false,fromGuide=false){
 if(shockSaving)return;
 if(startupShockBlocksRoutine()){
  if(mode==='fresh'&&pendingStartupShock())return fresh();
  return shockStartupBlock();
 }
 if(mode==='weekly'&&!advanced)return openSimpleShock(fromGuide);
 if(mode==='weekly'&&cur()){const hold=routineShockHold();if(hold)return showRoutineShockHold(hold);}
 simpleShockFromGuide=false;
 if(!cur()){show('home');return notify('Select a facility pool first.')}
 if(mode==='fresh'&&!freshBalanced())return notify('Complete Calcium, TA and pH before startup shock.');
 const beginner=mode==='weekly'&&typeof cleaningEquipment==='function'&&cleaningEquipment().residential;
 shockMode=mode;shockPool=cur().id;shockCalculated=null;shockRecorded=false;show('shock');
 $('shockForm').innerHTML=`<div class="card"><h3>${mode==='fresh'?'Fresh Fill — Initial Shock':'Weekly / As-needed Shock'} · ${esc(cur().n)}</h3><p>${mode==='fresh'?'Use compatible chlorinated shock to provide initial sanitation while the bromine feeder establishes its residual. Follow the shock label and start the bromine feeder according to its instructions. Test and maintain sanitizer during the transition; one shock dose does not guarantee ongoing sanitation.':(beginner?'Shock is a treatment that helps remove waste from the water. It is separate from topping up water or adding tablets. Look at your product container and select its type below. If unsure, contact Mark before adding anything.':'Review shock treatment weekly and after heavy use. Shock after the last use of the day when possible. Follow the selected product’s label for treatment frequency.')}</p><p><b>Choose one shock product. Do not add both types as a combined treatment.</b></p><label for="shockType">${beginner?'What kind of shock is on your product label?':'Shock type'}</label><select id="shockType" onchange="shockTypeChanged()">${beginner?'<option value="">Choose the product type</option>':''}${Object.entries(SHOCK_TYPES).filter(([k])=>mode!=='fresh'||k!=='mps').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><div id="shockProductSteps"${beginner?' class="hidden"':''}><div id="shockAdvice"></div><p id="shockRateSummary" aria-live="polite"></p><details id="shockSetup" open><summary>Change product / dose rate</summary><p>Example rate: 16 oz per 10,000 gallons for a product with this label rate. Use this rate only when it matches the product label for the intended treatment. Change the product and rate here as needed. The app scales that rate to the selected pool’s gallons. For a label rate in bags, enter the net weight printed on one bag so the app can calculate a weight to measure.</p><label for="shockProfile">Saved product setup</label><select id="shockProfile" onchange="loadShockProfile()"><option value="">Select saved setup</option>${shockProfiles.map((p,i)=>p.mode===mode?`<option value="${i}">${esc(p.name)}</option>`:'').join('')}</select><label for="shockName">Exact product name</label><input id="shockName" oninput="invalidateShock()">${numeric('shockAmount','Label amount','invalidateShock()')}<label for="shockUnit">Label unit</label><select id="shockUnit" onchange="shockUnitChanged()"></select><div id="shockBagWeightFields" class="hidden">${numeric('shockBagWeight','Net weight of one bag (from the package)','invalidateShock()')}<label for="shockBagWeightUnit">Bag weight unit</label><select id="shockBagWeightUnit" onchange="invalidateShock()"><option value="">Select a unit</option><option value="lb">lb</option><option value="oz">oz by weight</option><option value="g">g</option></select></div>${numeric('shockGallons','Gallons treated by label amount','invalidateShock()')}<div id="shockDryMeasureFields"><label for="shockDryGramsPerTsp">Product label: grams in one level teaspoon (optional)</label><input id="shockDryGramsPerTsp" type="number" min="0" step="any" inputmode="decimal" oninput="invalidateShock()"><p class="muted">Use only a conversion supplied for the exact dry product.</p></div><label for="shockWait">Label circulation / wait time</label><input id="shockWait" oninput="invalidateShock()"><label for="shockReentry">Label re-entry conditions</label><input id="shockReentry" oninput="invalidateShock()"><button class="secondary" onclick="saveShockProfile()">Save Product Setup</button></details><div id="bromideCheck"></div>${check('shockBalanced','Water balance, including pH, meets the product instructions, and equipment is ready.')}${check('shockCompatible','This exact product is labeled for this pool/spa, this treatment and its bromine system. The entered dose and units match its label.')}${check('shockVacant','No one is in the water.')}<button onclick="calculateShock()">Calculate Shock Dose</button><div id="shockResult" aria-live="polite"></div></div><button class="secondary" onclick="${mode==='fresh'?"show('fresh')":beginner?"show('home')":"show('logs')"}">${mode==='fresh'?'Return to Fresh Fill':beginner?'Return to Home':'Return to Logs'}</button></div>`;
 $('shockType').value=beginner?'':'dichlor';shockTypeChanged();
 if(fromGuide)$('shockForm').insertAdjacentHTML('beforeend','<button onclick="guideResumeShock()">Continue maintenance after recording shock</button>');
}
function updateShockRateSummary(){
 const el=$('shockRateSummary');if(!el)return;
 const amount=$('shockAmount').value,gallons=$('shockGallons').value,unit=$('shockUnit').value;
 el.textContent=amount&&gallons?'Dose rate: '+amount+' '+(SHOCK_UNITS[unit]||unit)+' per '+gallons+' gallons. Confirm this matches your product label.':'Enter the treatment rate from your product label below.';
}
function invalidateShock(){updateShockRateSummary();shockCalculated=null;shockRecorded=false;if($('shockResult'))$('shockResult').innerHTML=''}
function shockUnitChanged() {
 const usesBags = $('shockUnit').value === 'bag';
 $('shockDryMeasureFields')?.classList.toggle('hidden',$('shockType').value==='liquid');
 $('shockBagWeightFields').classList.toggle('hidden', !usesBags);
 invalidateShock();
}
function shockTypeChanged(){
 invalidateShock();const type=$('shockType').value;const steps=$('shockProductSteps');if(steps)steps.classList.toggle('hidden',!type);if(!type){$('shockCompatible').checked=false;return;}
 for(const id of ['shockName','shockAmount','shockGallons','shockWait','shockReentry','shockBagWeight','shockBagWeightUnit','shockDryGramsPerTsp'])$(id).value='';$('shockProfile').value='';$('shockSetup').open=true;
 $('shockUnit').innerHTML=(type==='dichlor'?['bag','oz','g','lb']:type==='liquid'?['floz','ml']:['oz','g','lb']).map(k=>`<option value="${k}">${SHOCK_UNITS[k]}</option>`).join('');
 $('shockAdvice').innerHTML=type==='mps'?'<p class="warning"><b>MPS is an oxidizer, not a stand-alone sanitizer.</b> May be an alternative for sensitive skin. For bromine activation, a bromide reserve and a label-approved combination are required.</p>':`<p>${type==='calhypo'?'Calcium hypochlorite adds calcium; review calcium hardness and equipment compatibility.':type==='dichlor'?'Dichlor adds stabilizer (CYA); check whether the product is permitted for this installation.':'Use a pool/spa-labeled liquid chlorine product. Measure liquid volume, not dry weight.'} Chlorine can activate an existing bromide reserve. Without a bromide source it will not create bromine. Never put shock in a bromine feeder or mix concentrated products.</p>`;
 $('bromideCheck').innerHTML=type==='mps'?check('shockBank',shockMode==='fresh'?'A bromide source has been added and mixed according to its label, and both labels authorize MPS activation.':'A bromine system is established; the shock label permits this use.'):'';
 if(type==='dichlor'||type==='mps'){
  $('shockName').value=type==='mps'?'Non-chlorinated shock — generic estimate':'Dichlor shock — generic estimate';$('shockAmount').value='16';$('shockGallons').value='10000';$('shockUnit').value='oz';$('shockSetup').open=false;
  $('shockWait').value=SHOCK_WAIT;
  $('shockReentry').value='Reopen only after sanitizer and pH meet product-label and facility requirements.';
 }
 shockUnitChanged();
 $('shockCompatible').checked=false;
}
function readShockSetup(){
 const type=$('shockType').value,name=$('shockName').value.trim(),amount=Number($('shockAmount').value),gallons=Number($('shockGallons').value),unit=$('shockUnit').value,wait=$('shockWait').value.trim(),reentry=$('shockReentry').value.trim();
 if(shockMode==='fresh'&&type==='mps')throw new Error('Use chlorinated shock for this fresh-fill procedure. MPS is available for established-system maintenance.');
 if(!SHOCK_TYPES[type]||!name||!wait||!reentry)throw new Error('Enter the exact product, label dose, timing and re-entry conditions.');
 if(!(type==='dichlor'?['bag','oz','g','lb']:type==='liquid'?['floz','ml']:['oz','g','lb']).includes(unit))throw new Error('Use the appropriate liquid or dry-weight unit.');
 const profile = {type,name,amount,gallons,unit,wait,reentry,mode:shockMode};
 const gramsPerTsp=Number($('shockDryGramsPerTsp').value);
 if(type!=='liquid'&&$('shockDryGramsPerTsp').value!==''){if(!Number.isFinite(gramsPerTsp)||gramsPerTsp<=0)throw Error('Enter a positive product-label weight per teaspoon or leave blank.');profile.gramsPerTsp=gramsPerTsp;}
 if (unit === 'bag') {
  profile.bagWeight = Number($('shockBagWeight').value);
  profile.bagWeightUnit = $('shockBagWeightUnit').value;
 }
 measuredShockDose(profile, cur().g);
 return profile;
}
function saveShockProfile(){try{const profile=readShockSetup();const prior=shockProfiles.findIndex(x=>x.name===profile.name&&x.mode===profile.mode),next=[...shockProfiles];if(prior>=0)next[prior]=profile;else next.push(profile);persist('shockProfilesV53',next);shockProfiles=next;notify('Product setup saved for this treatment type.')}catch(e){alert(e.message)}}
function loadShockProfile(){const p=shockProfiles[Number($('shockProfile').value)];if($('shockProfile').value===''||!p)return;if(p.mode!==shockMode){$('shockProfile').value='';return alert('This setup is for a different treatment. Enter the correct initial or regular label dose.')}if(!SHOCK_TYPES[p.type])return;if(shockMode==='fresh'&&p.type==='mps')return alert('This older MPS startup profile cannot be used for the chlorinated fresh-fill procedure. Choose a compatible chlorinated product.'); $('shockType').value=p.type;shockTypeChanged();for(const [id,key]of [['shockName','name'],['shockAmount','amount'],['shockGallons','gallons'],['shockUnit','unit'],['shockWait','wait'],['shockReentry','reentry']])$(id).value=key==='wait'&&p[key]===OLD_SHOCK_WAIT?SHOCK_WAIT:p[key];
 $('shockDryGramsPerTsp').value=p.gramsPerTsp??'';
 if (p.unit === 'bag') {
  $('shockBagWeight').value = p.bagWeight ?? '';
  $('shockBagWeightUnit').value = p.bagWeightUnit ?? '';
 }
 shockUnitChanged();
 $('shockSetup').open = p.unit === 'bag' && (!p.bagWeight || !p.bagWeightUnit);
}
function calculateShock(){
 invalidateShock();try{
  if(cur()?.id!==shockPool)throw new Error('Pool selection changed. Reopen Shock to calculate for the selected pool.');
  if(shockMode==='fresh'&&!freshBalanced())throw new Error('Fresh-fill balance readings changed. Recheck Calcium, TA and pH.');
  if(startupShockBlocksRoutine())throw new Error('Startup shock is already recorded. Do not add another shock.');
  if(shockMode!=='fresh'){const hold=routineShockHold();if(hold)throw new Error(hold);}
  const p=readShockSetup(),ph=shockMode==='fresh'?value('v3'):null;
  if(!['shockBalanced','shockCompatible','shockVacant'].every(id=>$(id).checked))throw new Error('Confirm water balance, product-label compatibility and an empty pool.');
  if(p.type==='mps'&&!$('shockBank').checked)throw new Error('MPS alone does not establish sanitizer. Establish the approved bromine system first.');
  const { dose, doseUnit } = measuredShockDose(p, cur().g);
  if (!Number.isFinite(dose) || dose < .001) {
   throw new Error('Calculated amount is outside the supported range. Verify the label and units.');
  }
  const bagBasis = p.unit === 'bag' ?
   ' (' + f(p.bagWeight, 3) + ' ' + SHOCK_UNITS[p.bagWeightUnit] + ' per bag)' : '';
  const alternateWeight = '';
  shockCalculated={...p,dose,doseUnit,poolId:cur().id,pool:cur().n,poolGallons:cur().g,ph};
  $('shockResult').innerHTML=`<hr><p class="muted">ADD NOW — ${p.type==='liquid'?'LIQUID VOLUME':'BY WEIGHT'}</p><div class="dose">${doseUnit==='oz'?wt(dose)+' by weight':formatDryVolume(doseUnit==='ml'?dose/29.5735295625:dose,false)+' (liquid volume)'}</div>${doseUnit==='oz'?'<p><b>'+doseGrams(dose)+'</b></p>':doseUnit==='ml'?'<p>'+f(dose,3)+' mL</p>':''}${alternateWeight ? '<p>' + alternateWeight + '</p>' : ''}${doseUnit==='oz'?shockVolumeChoice(dose,p.gramsPerTsp):''}<p><b>${esc(p.name)}</b></p><p>Based on the configured rate (confirm against the label): ${f(p.amount,3)} ${p.unit === 'bag' && p.amount === 1 ? 'bag' : SHOCK_UNITS[p.unit]}${bagBasis} per ${f(p.gallons)} GAL × ${f(cur().g)} GAL. No TA cap or half-dose reduction is applied to shock.</p><p class="muted">${p.type==='liquid'?'Use a dedicated liquid measure.':'Use either the weight or supported volume method. Product label takes precedence.'}</p><div class="workflow">FOLLOW LABEL CIRCULATION &amp; WAIT TIME<br><small>Defer pH testing. Check sanitizer when the product label and test method permit.</small></div><p><b>Label timing:</b> ${esc(p.wait)}</p><p><b>Re-entry conditions:</b> ${esc(p.reentry)}</p><p class="warning">${esc(SHOCK_FOLLOWUP)} Do not add another chemical until the applicable instructions permit it.</p><label for="shockInitials">Initials</label><input id="shockInitials" maxlength="12">${check('shockApplied','I have actually added this amount to the selected pool.','')}<button id="recordShock" onclick="recordShock()">Save Shock Treatment in History</button><p>Record only an actual addition, not a planned or demonstration dose.</p>`;
 }catch(e){$('shockResult').innerHTML='<p class="bad">'+esc(e.message)+'</p>'}
}
async function recordShock(){
 if(!shockCalculated||shockRecorded||shockSaving||cur()?.id!==shockCalculated.poolId)return;
 if(startupShockBlocksRoutine())return shockStartupBlock();
 if(!$('shockApplied').checked||!$('shockInitials').value.trim())return alert('Confirm the actual addition'+($('shockInitials').value.trim()?'':' and enter initials')+'.');
 const s=shockCalculated,r={id:uid(),date:new Date().toISOString(),mode:shockMode==='fresh'?'Fresh Fill Shock':'Weekly / As-needed Shock',poolId:s.poolId,pool:s.pool,gallons:s.poolGallons,initials:$('shockInitials').value.trim(),readings:{...(Number.isFinite(s.ph)?{pH:s.ph}:{}),Product:s.name,'Shock type':SHOCK_TYPES[s.type],Dose:`${f(s.dose,3)} ${SHOCK_UNITS[s.doseUnit]}`},shock:s,note:'Actual addition recorded. Defer pH testing until reliable; sanitizer can be checked using the appropriate method after the label wait. Confirm re-entry conditions. Label timing: '+s.wait+' Re-entry: '+s.reentry};
 if(shockMode==='fresh')r.startupBalance={Calcium:value('v1'),TA:value('v2'),pH:value('v3')};
 const button = $('recordShock');
 button.disabled = true;shockSaving=true;
 let saved=false;
 try{saved=await window.facilityLogs.append('history',r);}catch(e){notify('Saving could not be confirmed. Keep this form open and retry.');}finally{shockSaving=false;if(!saved)button.disabled=false;}
 if(!saved)return;
 if(r.mode==='Fresh Fill Shock')freshLoggedShock=r;
 if (shockCalculated !== s || $('recordShock') !== button) {
  notify(window.localMode ? 'Addition saved on this device.' : 'Addition saved to shared history.');
  return;
 }
 shockRecorded = true;
 window.waterAppUpdates?.markSaved($('shockForm'));
 if(r.mode==='Fresh Fill Shock'&&freshPool===s.poolId){
  freshShockRecorded=true;showStartupRetest();
  window.waterAppUpdates?.markSaved($('steps'));
  show('fresh');$('freshRetest').scrollIntoView?.({block:'start'});
  return notify('Initial shock saved. Next: verify startup readings after the label wait.');
 }
 notify('Addition recorded. This does not authorize re-entry.');
 if(typeof reminderOfferAfterShock==='function')reminderOfferAfterShock(s.poolId);
 if(simpleShockFromGuide){simpleShockFromGuide=false;guideResumeShock();}
}
const freshBeforeShock=fresh;
fresh=function(){freshBeforeShock();if(!cur()||!$('s4'))return;freshPool=cur().id;const pending=pendingStartupShock();freshShockRecorded=!!pending;
 $('s4').innerHTML=`<div class="card"><h3>4. Initial Shock & Bromine Startup</h3><p class="warning"><b>Fresh Fill requires initial chlorinated shock.</b> The calculator defaults to 1 lb of dichlor shock per 10,000 gallons, adjustable to the product’s labeled startup rate (the app calculates the pool amount) before the bromine feeder establishes its residual.</p><p><b>Fresh fill: use chlorinated shock for initial sanitation while the bromine feeder establishes its residual.</b> Choose a compatible product labeled for this installation and follow its startup dose. Start and adjust the bromine feeder according to its instructions. Never put shock in the feeder or mix concentrated products.</p><p>Follow the startup shock label for circulation and wait time. Check sanitizer after the label-directed wait with a test appropriate for the sanitizer and oxidizer present. Defer pH testing until oxidizer interference has subsided. Test and maintain the label-required chlorine residual during startup. Do not assume a single shock dose lasts until the feeder catches up.</p><details><summary>Testing during the chlorine-to-bromine transition</summary><p>Before bromine is established, follow the chlorine product and test-kit instructions. Do not treat a reading on a bromine scale as proof that the feeder has established bromine. During mixed-sanitizer conditions, follow the kit manufacturer’s procedure or obtain testing guidance. Product and facility requirements govern use during this transition.</p><p>A bromide starter is not required by this app’s feeder-startup workflow; use one only when your bromine-system instructions call for it. Once established, maintain the app bromine target of 3–5 ppm, aiming for 4, subject to the product and facility requirements. The final checks below confirm completion of bromine startup, not the interim chlorine stage.</p><p>Non-chlorine MPS alone does not sanitize fresh water. It remains available for compatible maintenance treatment after startup.</p></details><button id="initialShockButton" onclick="openShock('fresh')">Calculate Initial Shock</button><p id="startupStatus">Initial shock has not been recorded.</p><div id="freshRetest" class="hidden">${check('freshEstablished','The bromine system is established, I followed the label wait, and this bromine reading is reliable.','checkFreshRetest()')}${aids(4)}${numeric('v4','Retested bromine — app target 3–5 ppm, aim 4','checkFreshRetest()')}<div id="r4" aria-live="polite"></div><button type="button" id="finishFreshFill" onclick="saveFreshFill()" disabled>Save Fresh Fill &amp; Return Home</button></div></div>`;
 if(pending){
  showStartupRetest();
  const prior=pending.startupBalance;
  if(prior){
   ['Calcium','TA','pH'].forEach((k,i)=>{const id='v'+(i+1);$(id).value=String(prior[k]);syncReading(id);});
   upd();$('freshRetest').scrollIntoView?.({block:'start'});
  }else $('startupStatus').textContent='Initial shock is already recorded. Re-enter the balance checks above to resume the startup retest; do not shock again.';
 }else if(startupShockBlocksRoutine()){
  $('initialShockButton').hidden=true;
  $('startupStatus').textContent='A startup shock was already recorded today. Do not add another shock from this screen.';
 }
};
upd=function(){if(!cur())return;const g=cur().g,v=[1,2,3].map(i=>value('v'+i));setDemand(v[2],'demand','drops');$('taPHWrap').classList.toggle('hidden',!(valid(v[1])&&v[1]>120));let gate=true;for(let i=1;i<=3;i++){$('s'+i).classList.toggle('hidden',!gate);if(!gate){$('v'+i).value='';$('r'+i).innerHTML='';continue}const n=v[i-1];if(n===null){$('r'+i).innerHTML='';gate=false;continue}if(!valid(n,i===3)){$('r'+i).textContent='Enter a valid reading.';gate=false;continue}const r=i===1?ca(n,g):i===2?ta(n,g,value('taPH')):ph(n,g,+$('drops').value);$('r'+i).innerHTML=out(r);gate=['IN RANGE','MINIMUM MET'].includes(r.status)}$('s4').classList.toggle('hidden',!gate);if($('freshRetest')&&freshShockRecorded){if(!gate)$('freshEstablished').checked=false;checkFreshRetest()}};
function freshRetestReady(){
 const b=value('v4');
 return freshBalanced()&&freshShockRecorded&&valid(b)&&b>=3&&b<=5&&$('freshEstablished').checked;
}
function checkFreshRetest(){
 if(!freshShockRecorded)return;
 const ready=freshRetestReady();
 $('finishFreshFill').disabled=!ready||freshSaving;
 $('r4').innerHTML=ready?'<p class="ok">Bromine meets the app target.</p><p>Saving records the startup check; it does not clear the pool for use. Before use, verify pH once sanitizer no longer interferes and follow the product-label and facility requirements.</p>':'<p class="bad">Keep the pool closed. Complete the approved startup and label wait, then verify a reliable bromine reading.</p>';
}
async function saveFreshFill(){
 if(freshSaving||!freshRetestReady())return;
 const pool=cur(),shock=pendingStartupShock();
 if(!shock)return notify('This startup is already completed or no matching initial shock was found.');
 const r={id:uid(),poolId:pool.id,pool:pool.n,gallons:pool.g,date:new Date().toISOString(),mode:'Fresh Fill Complete',startupShockId:shock.id,readings:{Calcium:value('v1'),TA:value('v2'),Bromine:value('v4')},note:'Post-shock bromine recorded. No post-shock pH was recorded in this step. Saving does not clear the pool for use.'};
 freshSaving=true;checkFreshRetest();
 let saved=false;
 try{saved=await window.facilityLogs.append('history',r);}catch(e){}finally{freshSaving=false;if(page==='fresh'&&freshPool===pool.id)checkFreshRetest();}
 if(!saved)return notify('Fresh Fill was not saved. Please retry.');
 freshCompletedId=shock.id;
 window.waterAppUpdates?.markSaved($('steps'));freshShockRecorded=false;
 show('home');notify('Fresh Fill saved to History.');
}

exportHistory=function(){downloadCSV([['Date','Time','Mode','Pool ID','Pool','Gallons','Calcium','TA','pH','Bromine','Temperature','Initials','Notes','Shock Product','Shock Type','Shock Dose','Shock Unit','Label Amount','Label Gallons','Label Timing','Label Re-entry','Label Unit','Bag Net Weight','Bag Weight Unit'],...scopedRecords().map(x=>[x.date,x.time,x.mode,x.poolId,x.pool,x.gallons,x.readings?.Calcium,x.readings?.TA,x.readings?.pH,x.readings?.Bromine,x.readings?.Temperature,x.initials,x.note,x.shock?.name,x.shock?.type,x.shock?.dose,x.shock?.doseUnit??x.shock?.unit,x.shock?.amount,x.shock?.gallons,x.shock?.wait,x.shock?.reentry,x.shock?.unit,x.shock?.bagWeight,x.shock?.bagWeightUnit])],'water-chemistry-history.csv')};
$('ref').insertAdjacentHTML('beforeend',`<div class="card"><h3>Weekly Shock & Fresh Fill</h3><p>Review oxidation weekly and after heavy use. Frequency and dose must match the product and installation. This is routine treatment guidance, not a fecal-incident, outbreak or biofilm-remediation procedure.</p><p><b>Fresh fill:</b> balance the water, apply compatible chlorinated shock at its labeled startup rate, and operate the bromine feeder according to its instructions. Test and maintain the labeled chlorine residual while the feeder establishes the bromine system; do not assume one dose lasts through the transition. A bromide starter needs an approved oxidizer to become active bromine. Shock alone cannot create bromine in water with no bromide source. MPS alone does not sanitize fresh water.</p><h4>Choose one compatible shock</h4><ul><li><b>Non-chlorine MPS:</b> oxidation of contaminants; can activate an established bromide reserve when the product system permits. It is not a stand-alone disinfectant.</li><li><b>Calcium hypochlorite:</b> chlorinated shock; adds calcium. Check hardness and equipment compatibility.</li><li><b>Dichlor:</b> chlorinated shock; adds CYA. Check installation restrictions.</li><li><b>Liquid sodium hypochlorite:</b> chlorinated treatment measured by liquid volume. Use a product labeled for the intended treatment.</li></ul><p>Never mix concentrated products, share a feeder with an incompatible chemical, or add different shock types together.</p><h4>Dose examples — not universal rates</h4><p><b>Natural Chemistry Spa Oxidizing Shock:</b> its published initial oxidation rate is 2 oz by weight per 300 GAL (RISE 375 GAL: 2.5 oz), but this is not a substitute for chlorinated startup sanitation in this app. Its regular rate is 1 oz per 300 GAL (RISE: 1.25 oz), after use and weekly when unused. Maintain circulation for at least 30 minutes. This product is an oxidizer, not a sanitizer.</p><p><b>HTH Pool Care Shock:</b> this calcium-hypochlorite product provides weekly pool-shock directions. Use the net weight and treatment rate on the exact package; packet sizes can differ. Pool directions are not approval for spa use or a fresh-fill dose. Check the current package, product applicability and handling of opened containers before use.</p><p>Enter the applicable label amount and treated gallons in the calculator. Different brands, blends and strengths can have different rates. Do not apply the 30 ppm TA cap or the TA/pH half-dose rule to shock.</p><h4>After shock</h4><p>Shock after the last use of the day when possible. Follow the product label for circulation and wait time. ${esc(SHOCK_FOLLOWUP)}</p><h4>About the TA cap</h4><p>The 30 ppm cap remains an operator-selected treatment ceiling, not an industry-certified universal maximum. The retained TA/pH calculations are tied to their stated chemical strengths; a different formulation needs label-specific verification.</p><p>Sources: <a href="https://www.phta.org/consumer/safety/hot-tub-safety/" target="_blank" rel="noopener">PHTA weekly / as-needed shocking guidance</a> · <a href="https://naturalchemistry.com/spa-products/spa-maintenance/spa-oxidizing-shock/" target="_blank" rel="noopener">Natural Chemistry dosing</a> · <a href="https://hthpools.com/products/hth-pool-care-shock" target="_blank" rel="noopener">HTH Pool Care Shock</a> · <a href="https://hthpools.com/products/hth-spa-bromine-reserve" target="_blank" rel="noopener">HTH bromide startup</a> · <a href="https://www.taylortechnologies.com/en/content/technical-supportfaqs" target="_blank" rel="noopener">Taylor test interferences</a></p><button class="secondary" onclick="openShock('weekly')">Open Shock Calculator</button></div>`);
