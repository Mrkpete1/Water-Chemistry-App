// Optional customer-focused interface. Uses existing pool IDs, logs and confirmed care saves.
const beginnerSection=document.createElement('section');
beginnerSection.id='beginner';beginnerSection.className='hidden';document.querySelector('main').append(beginnerSection);
const beginnerKey=(suffix,poolId=cur()?.id)=>'beginnerV563:'+suffix+':'+poolId;
function beginnerEnabled(){const pool=cur();if(!pool)return false;const saved=appStorage.getItem(beginnerKey('mode'));return saved===null?!!cleaningEquipment().residential:saved==='1';}
function toggleBeginner(mode){if(!cur())return;try{appStorage.setItem(beginnerKey('mode'),mode?'1':'0');renderHomeMaintenanceSummary();}catch(e){notify('Could not save this device preference.');}}
function recentDailyReadings(limit=10){return DAILY.filter(r=>r.poolId===cur()?.id&&valid(r.bromine)&&valid(r.pH,true)).sort((a,b)=>(String(b.date)+' '+(b.time||'')).localeCompare(String(a.date)+' '+(a.time||''))).slice(0,limit);}
function recentWeeklyReadings(limit=3){return WEEKLY.filter(r=>r.poolId===cur()?.id&&valid(r.calcium)&&valid(r.ta)).sort((a,b)=>(String(b.date)+' '+(b.time||'')).localeCompare(String(a.date)+' '+(a.time||''))).slice(0,limit);}
function recentTreatments(limit=4){return HISTORY.filter(r=>r.poolId===cur()?.id&&r.shock).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,limit);}
function lastWorkingFeeder(){return maintenanceRecords.filter(r=>r.poolId===cur()?.id&&r.task==='feeder-note'&&String(r.note||'').startsWith('Working setting confirmed:')).sort((a,b)=>String(b.recorded).localeCompare(String(a.recorded)))[0];}
function customerNextAction(){
 const last=latestDailyWater();
 if(pendingStartupShock())return ['Finish fresh-fill startup','Follow the recorded shock label. Do not add a second shock.','fresh()','Resume Fresh Fill'];
 if(!last)return ['Test your water','Start with bromine and pH.','startGuideTask(\'daily\')','Test My Water'];
 if(last.bromine>BROMINE_HIGH)return ['Bromine is high','Pause shock and tablets. Keep circulation running and the pool closed. Retest before use.','startGuideTask(\'daily\')','Retest Water'];
 if(last.bromine<3)return ['Bromine is low','Confirm the reading; use the corrective treatment instructions in Daily Tests. Keep the pool closed.','startGuideTask(\'daily\')','Review / Retest'];
 if(last.pH<7.2||last.pH>7.8)return ['pH needs attention','Retest and follow the demand-test instructions.','startGuideTask(\'daily\')','Review / Retest'];
 if(guideLatestNeedsCorrection('weekly'))return ['Weekly chemistry needs attention','Check calcium hardness and alkalinity.','startGuideTask(\'weekly\')','Weekly Tests'];
 return [last.date===maintenanceToday()?'Last readings in target':'New test needed','Test current water before every use. A saved reading is not clearance to swim.','startGuideTask(\'daily\')','Test My Water'];
}
function reminderGet(poolId=cur()?.id){try{const r=JSON.parse(appStorage.getItem(beginnerKey('retest',poolId))||'null');return r&&r.poolId===poolId?r:null;}catch{return null;}}
function reminderPut(r){try{appStorage.setItem(beginnerKey('retest',r.poolId),JSON.stringify(r));return true;}catch{notify('Retest reminder could not be saved.');return false;}}
function reminderClear(){if(!cur())return;try{appStorage.removeItem(beginnerKey('retest'));renderHomeMaintenanceSummary();if(page==='beginner')showBeginner('reminder');}catch{notify('Could not clear reminder.');}}
function reminderOfferAfterShock(poolId){reminderPut({poolId,kind:'shock',created:Date.now(),due:null});}
function treatmentWaitHold(){
 const r=reminderGet();
 return !!(r&&['shock','balance'].includes(r.kind)&&(r.due===null||r.due>Date.now()));
}
function reminderStatus(r=reminderGet(),now=Date.now()){
 if(!r)return '';
 if(r.due===null)return 'Shock recorded. Set a label-based follow-up reminder; defer pH until testing is reliable.';
 if(r.due<=now)return 'Retest reminder is due. Follow label timing and verify the water before use.';
 return 'Retest reminder: '+new Date(r.due).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit',month:'short',day:'numeric'})+'. Follow all longer label waits.';
}
function reminderMarkup(){const r=reminderGet();return '<div class="beginner-status"><p id="retestReminderStatus" role="status">'+esc(r?reminderStatus(r):'No retest reminder set.')+'</p><button class="secondary" onclick="showBeginner(\'reminder\')">'+(r?'Review Retest Reminder':'Set a Retest Reminder')+'</button></div>';}
function reminderPage(){
 const r=reminderGet(),kind=r?.kind||(latestDailyWater()?.bromine>BROMINE_HIGH?'high':'balance');
 return '<h3>Retest reminder</h3><p>This device remembers the reminder when you reopen the app. It does not send push alerts or mean the pool is safe to use. Only dismiss a treatment reminder after following the label and verifying reliable readings.</p>'+(r?'<p class="warning">'+esc(reminderStatus(r))+'</p>':'')+'<label for="retestKind">What are you following up?</label><select id="retestKind" onchange="reminderChangeKind()"><option value="balance" '+(kind==='balance'?'selected':'')+'>Routine balance chemical added</option><option value="shock" '+(kind==='shock'?'selected':'')+'>Shock / sanitizer treatment added</option><option value="high" '+(kind==='high'?'selected':'')+'>High bromine — waiting for level to fall</option><option value="topup" '+(kind==='topup'?'selected':'')+'>Fresh water top-up</option></select><label for="retestMinutes">Minutes from now (label wait or longer)</label><input id="retestMinutes" type="number" min="1" step="1" inputmode="numeric"><p class="muted" id="retestTiming"></p><button onclick="saveRetestReminder()">Save Reminder</button><button class="secondary" onclick="startGuideTask(\'daily\')">Enter Retest Results</button>'+(r?'<button class="secondary" onclick="reminderClear()">Dismiss Reminder</button>':'');
}
function reminderChangeKind(){
 const k=$('retestKind').value;
 $('retestMinutes').value=k==='balance'?'45':k==='high'?'1440':'';
 $('retestTiming').textContent=k==='balance'?'Allow at least 45 minutes for the app’s 15-minute circulation plus 30-minute wait, or longer if the label requires.':k==='shock'?'Enter the label-directed follow-up time. Do not immediately test pH after shock. A reminder is not permission to reopen.':k==='topup'?'Enter the time needed for thorough circulation and reliable readings.':'Keep normal circulation running; check daily and before use.';
}
function saveRetestReminder(){
 const k=$('retestKind').value,n=Number($('retestMinutes').value);
 if(!Number.isInteger(n)||n<(k==='balance'?45:1)||n>10080)return notify('Enter an appropriate interval in minutes (up to 7 days). Follow the product label.');
 if(reminderPut({poolId:cur().id,kind:k,created:Date.now(),due:Date.now()+n*60000})){notify('Retest reminder saved on this device.');show('home');}
}
function beginTopup(large){
 if(!cur()||guideBusy)return;guidePool=cur().id;guideReturn='home';guideSingle=!large;guideSteps=large?['daily','weekly']:['daily'];guideIndex=0;show('guided');drawGuide();
}
function recordedShockAfterReading(last){
 const recent=recentTreatments(1)[0];if(!recent||!last)return false;
 const shockTime=Date.parse(recent.date),readingTime=Date.parse(last.date+'T'+(last.time||'00:00'));
 return Number.isFinite(shockTime)&&Number.isFinite(readingTime)&&shockTime>=readingTime;
}
function readinessMessage(){
 const l=latestDailyWater();if(pendingStartupShock())return 'Fresh-fill startup is incomplete. Do not use the pool.';
 if(!l||l.date!==maintenanceToday())return 'No current daily reading. Test the water before using.';
 if(recordedShockAfterReading(l))return 'Shock was recorded after your last daily test. Follow label timing and obtain new reliable readings before use.';
 if(guideOutOfRange('daily',l)||guideLatestNeedsCorrection('weekly'))return 'A recorded reading needs correction. Keep the pool out of use.';
 const r=reminderGet();if(r&&r.due!==null&&r.due>Date.now())return 'A treatment follow-up reminder is pending. Follow the product label and verify reliable current water tests.';
 if(r&&r.kind==='shock'&&r.due===null)return 'Shock follow-up not scheduled. Follow the product label before testing and reuse.';
 return 'Last daily readings meet the app targets. Complete the current-use checks below; this is not a safety certification.';
}
function readinessReview(){
 const l=latestDailyWater(),checked=[...beginnerSection.querySelectorAll('.ready-check')].every(x=>x.checked),waiting=reminderGet();
 const recordedHold=!l||l.date!==maintenanceToday()||recordedShockAfterReading(l)||guideOutOfRange('daily',l)||guideLatestNeedsCorrection('weekly')||pendingStartupShock()||(waiting&&(waiting.due===null||waiting.due>Date.now()));
 $('readyResult').textContent=recordedHold?'Do not use until the open water-chemistry or treatment issue is resolved and verified.':checked?'Checklist complete. Confirm all manufacturer, product-label and site requirements before entering; the app cannot certify water safety.':'Complete the checks or address any problem before entering.';
}
function readyPage(){return '<h3>Ready to use?</h3><p class="warning">'+esc(readinessMessage())+'</p><div class="beginner-steps">'+['I have tested the actual water immediately before use; sanitizer and pH are reliable and within the applicable targets.','Any recent treatment has met its label wait and re-entry requirements.','Water is clear, at the correct operating level and temperature, and circulation is operating normally.','No outstanding equipment, maintenance or safety concerns.'].map(t=>'<label class="check"><input class="ready-check" type="checkbox" onchange="readinessReview()"> '+esc(t)+'</label>').join('')+'</div><p id="readyResult" role="status"></p><button onclick="startGuideTask(\'daily\')">Test My Water Now</button>';}
function trendPage(){
 const rows=recentDailyReadings(10).reverse();if(!rows.length)return '<h3>Bromine trend</h3><p>No daily readings to graph yet.</p><button onclick="startGuideTask(\'daily\')">Test My Water</button>';
 const max=Math.max(8,...rows.map(x=>x.bromine));return '<h3>Bromine trend</h3><p>Recent readings, ppm. Target 3–5 ppm. Amber = below target, red = above target.</p>'+rows.map(r=>'<div class="beginner-trend"><span>'+esc(r.date.slice(5)+' '+(r.time||''))+'</span><span style="background:#e6edf2;border-radius:3px;display:block"><span class="trend-bar '+(r.bromine>5?'trend-high':r.bromine<3?'trend-low':'')+'" style="width:'+Math.min(100,r.bromine/max*100)+'%"></span></span><b>'+f(r.bromine)+' ppm</b></div>').join('')+'<p class="muted">Chart maximum '+f(max)+' ppm. Values are recorded tests, not predictions. Check whether tablet or dial changes occurred between readings.</p><button class="secondary" onclick="showBeginner(\'feeder\')">Feeder History & Settings</button>';
}
function feederPage(){
 const last=latestFeederNote(),working=lastWorkingFeeder(),b=latestDailyWater()?.bromine;
 return '<h3>Bromine feeder settings</h3>'+(Number.isFinite(b)&&b>BROMINE_HIGH?'<p class="warning">Bromine is high — no additional tablets. Reduce/pause the feeder as instructed.</p>':'')+(working?'<p><b>Last setting you confirmed was working:</b><br>'+esc(working.note)+' · '+esc(working.date)+'</p>':'<p>No working setting recorded yet.</p>')+(last?'<p><b>Most recent feeder check:</b><br>'+esc(last.note)+' · '+esc(last.date)+'</p>':'')+'<p>Record the setting, tablets remaining, and how many you added today (if any). Check weekly and replenish only as needed.</p>'+ (selectedCareModel(cur())==='RISE'&&cleaningEquipment().residential?'<p>Low-use residential RISE: one or two tablets at a time may suffice. Do not add two automatically each week.</p>':'')+'<label for="workingDial">Current dial setting (if equipped)</label><input id="workingDial" maxlength="40" placeholder="e.g. 0.5"><label for="workingTabs">Tablets currently remaining</label><input id="workingTabs" type="number" step="0.25" min="0" inputmode="decimal"><label for="workingTabsAdded">Tablets added today (optional)</label><input id="workingTabsAdded" type="number" min="0" step="1" inputmode="numeric" placeholder="e.g. 2; enter 0 if none"><label for="workingExtra">Notes (optional)</label><textarea id="workingExtra" maxlength="250"></textarea><label class="check"><input id="workingConfirmed" type="checkbox" '+(!(b>=3&&b<=5&&latestDailyWater()?.date===maintenanceToday())?'disabled':'')+'> I have observed this setting maintaining suitable bromine readings over time (today’s reading is also in range).</label><button id="workingSave" onclick="saveWorkingFeeder()">Save Feeder Observation</button><button class="secondary" onclick="show(\'maintenance\')">Feeder Instructions</button>';
}
async function saveWorkingFeeder(){
 const pool=cur(),dial=$('workingDial').value.trim(),raw=$('workingTabs').value,added=$('workingTabsAdded').value,extra=$('workingExtra').value.trim(),stable=$('workingConfirmed').checked,n=Number(raw),last=latestDailyWater();
 if(!dial&&raw===''&&added===''&&!extra)return notify('Enter a feeder observation.');
 if($('workingTabs').validity?.badInput||(raw!==''&&(!Number.isFinite(n)||n<0)))return notify('Enter a nonnegative tablet count.');
 if($('workingTabsAdded').validity?.badInput||(added!==''&&(!Number.isInteger(Number(added))||Number(added)<0)))return notify('Enter a whole, nonnegative number of tablets added.');
 if(stable&&(!last||last.date!==maintenanceToday()||last.bromine<3||last.bromine>5))return notify('Save a current in-range bromine reading first.');
 const note=(stable?'Working setting confirmed: ':'Observation: ')+[dial?'Dial '+dial:'',raw!==''?'Tablets remaining '+n:'',added!==''?'Tablets added: '+Number(added):'',last?'Last bromine '+f(last.bromine)+' ppm on '+last.date:'',extra].filter(Boolean).join(' · ');
 const row={poolId:pool.id,pool:pool.n,id:uid(),date:maintenanceToday(),recorded:new Date().toISOString(),task:'feeder-note',label:'Feeder observation',initials:appStorage.getItem('guideInitials')||'Operator',note};
 const button=$('workingSave');button.disabled=true;const previous=maintenanceRecords,next=[...previous,row];
 try{if(await persistCare('poolMaintenanceV547',next,previous)){maintenanceRecords=next;window.waterAppUpdates?.markSaved(beginnerSection);notify('Feeder observation saved.');if(cur()?.id===pool.id&&page==='beginner')showBeginner('feeder');}}finally{button.disabled=false;}
}
function customerSupportText(){
 const pool=cur(),daily=recentDailyReadings(7),weekly=recentWeeklyReadings(),treatments=recentTreatments(),feeder=latestFeederNote(),working=lastWorkingFeeder();
 return ['Hi Mark,','', 'Pool: '+pool.n+' ('+pool.g+' gallons)','App version: '+document.querySelector('meta[name=app-version]').content,'','Recent daily readings:',...daily.map(r=>r.date+' '+(r.time||'')+' — bromine '+r.bromine+' ppm, pH '+r.pH+(r.bromine>BROMINE_PH_HOLD?' (unverified)':'')),...(daily.length?[]:['None recorded']),'','Recent weekly readings:',...weekly.map(r=>r.date+' — calcium '+r.calcium+' ppm, alkalinity '+r.ta+' ppm'),...(weekly.length?[]:['None recorded']),'','Recent recorded shock treatments:',...treatments.map(r=>String(r.date).slice(0,16)+' — '+(r.shock.name||'Shock')+'; '+f(r.shock.dose,3)+' '+r.shock.doseUnit),...(treatments.length?[]:['None recorded']),'','Last feeder check: '+(feeder?feeder.date+' '+feeder.note:'None recorded'),'Last confirmed working setting: '+(working?working.date+' '+working.note:'None recorded'),'','My question: '].join('\n');
}
function helpPage(){return '<h3>I need help</h3><p>Review this summary of your selected pool before sending it. No message is sent automatically. Add your question or photos in the email draft.</p><label for="customerSupportDraft">Summary to send</label><textarea id="customerSupportDraft" rows="12">'+esc(customerSupportText())+'</textarea><button onclick="emailCustomerSummary()">Create Email to Mark</button><button class="secondary" onclick="copyCustomerSummary()">Copy Summary</button><p><a href="tel:+19044138086">Call Mark</a> · <a href="sms:+19044138086">Text Mark</a></p>';}
function emailCustomerSummary(){location.href='mailto:mpeterson@hydroworx.com?subject='+encodeURIComponent('Pool Care — '+cur().n)+'&body='+encodeURIComponent($('customerSupportDraft').value);}
async function copyCustomerSummary(){try{await navigator.clipboard.writeText($('customerSupportDraft').value);notify('Summary copied.');}catch{$('customerSupportDraft').select();notify('Select and copy the summary manually.');}}
function showBeginner(which){
 if(!cur())return notify('Select your pool first.');
 const pages={weekly:()=>'<h3>Weekly Maintenance</h3><p>Complete the tasks currently due, or record calcium and alkalinity separately.</p>'+guideReminderMarkup(guidePlan(),cleaningEquipment().residential)+'<button onclick="startGuideTask(\'weekly\')">Test Calcium &amp; Alkalinity</button>'+residentialCalendar()+'<button class="secondary" onclick="show(\'maintenanceTracker\')">Full Maintenance Checklist</button>',help:helpPage,ready:readyPage,trend:trendPage,feeder:feederPage,reminder:reminderPage,topup:()=>'<h3>I added water</h3><p>Bring water to the correct operating level and circulate thoroughly before testing. A normal top-up is not an automatic reason to shock.</p><button onclick="beginTopup(false)">Small Top-up — Test pH &amp; Bromine</button><button onclick="beginTopup(true)">Large Partial Refill — Test All Four</button><p class="muted">If the pool was completely drained and refilled, use the separate Fresh Fill workflow.</p><button class="secondary" onclick="fresh()">Complete Fresh Fill</button>'};
 if(!pages[which])return;beginnerSection.innerHTML='<div class="card">'+pages[which]()+'<button class="secondary" onclick="returnPoolCareTools()">Back to Pool Care Tools</button><button class="secondary" onclick="show(\'home\')">Back Home</button></div>';show('beginner');if(which==='reminder')reminderChangeKind();
}
function returnPoolCareTools(){show('home');const tools=$('poolCareTools');if(tools){tools.open=true;tools.scrollIntoView?.({block:'start'});}}
function beginnerTools(){return '<details id="poolCareTools"><summary>More pool care tools</summary><button class="secondary" onclick="showBeginner(\'trend\')">Bromine Trend</button><button class="secondary" onclick="showBeginner(\'feeder\')">My Feeder Settings</button><button class="secondary" onclick="show(\'maintenanceTracker\')">Full Maintenance Checklist</button></details>';}
const fullHomeRender53=renderHomeMaintenanceSummary;
renderHomeMaintenanceSummary=function(){
 fullHomeRender53();if(!cur())return;
 if(!beginnerEnabled()){homeSummary.insertAdjacentHTML('beforeend','<button class="secondary" onclick="toggleBeginner(true)">Switch to Beginner Mode</button>'+reminderMarkup()+'<details id="poolCareTools"><summary>Customer tools</summary><button class="secondary" onclick="showBeginner(\'ready\')">Ready to Use?</button><button class="secondary" onclick="showBeginner(\'topup\')">I Added Water</button><button class="secondary" onclick="showBeginner(\'trend\')">Bromine Trend</button><button class="secondary" onclick="showBeginner(\'feeder\')">My Feeder Settings</button><button class="secondary" onclick="showBeginner(\'help\')">Send Readings to Mark</button></details>');return;}
 const next=customerNextAction(),last=latestDailyWater(),warning=last&&guideOutOfRange('daily',last),due=guidePlan().length;
 homeSummary.innerHTML='<h3>'+esc(cur().n)+'</h3><p class="muted">Beginner Mode</p><div class="'+(warning?'warning':'beginner-status')+'"><b>'+esc(next[0])+'</b><p>'+esc(next[1])+'</p>'+(last?'<small>Last saved '+esc(last.date)+' · Br '+f(last.bromine)+' ppm · pH '+f(last.pH)+(last.bromine>BROMINE_PH_HOLD?' (unverified)':'')+'</small>':'')+'<button onclick="'+next[2]+'">'+esc(next[3])+'</button></div><div class="beginner-actions"><button class="beginner-primary" onclick="startGuideTask(\'daily\')">Test My Water</button><button class="beginner-primary" onclick="showBeginner(\'weekly\')">Weekly Maintenance'+(due?' · '+due+' due':'')+'</button><button class="beginner-primary secondary" onclick="showBeginner(\'help\')">I Need Help</button></div><button class="secondary" onclick="showBeginner(\'ready\')">Ready to Use?</button><button class="secondary" onclick="showBeginner(\'topup\')">I Added Water</button>'+reminderMarkup()+beginnerTools()+'<button class="secondary" onclick="toggleBeginner(false)">Exit Beginner Mode — Show Full Controls</button>';
 // Keep the three primary actions; avoid duplicate test buttons in the next-action panel.
 if(['Test My Water','Retest Water','Review / Retest'].includes(next[3]))homeSummary.querySelector('.beginner-status button')?.remove();
};
setInterval(()=>{const status=$('retestReminderStatus');if(status&&cur()&&page==='home')status.textContent=reminderGet()?reminderStatus():'No retest reminder set.'},30000);
renderHomeMaintenanceSummary();
