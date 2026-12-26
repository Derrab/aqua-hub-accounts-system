/* Address of your backend. Change this to your live server address when you deploy. */
var API_BASE=' https://aqua-hub-accounts-system.onrender.com';

var $=function(s){return document.querySelector(s)};
function api(p,b){return fetch(API_BASE+p,{method:b?'POST':'GET',headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined}).then(function(r){return r.json().then(function(j){if(!r.ok){var e=new Error(j.error||'Request failed');e.status=r.status;throw e}return j})})}
var K=function(n){return 'KSh '+Math.round(n).toLocaleString('en-KE')};
function toast(t){var e=$('#toast');e.textContent=t;e.classList.add('on');setTimeout(function(){e.classList.remove('on')},2400)}
$('#theme').onclick=function(){var r=document.documentElement,d=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;r.dataset.theme=d?'light':'dark'};

/* Calculators */
var R={nssfRate:.06,nssfCap:72000,shif:.0275,shifMin:300,ahl:.015,relief:2400,vat:.16};
function paye(g){var n=Math.min(g,R.nssfCap)*R.nssfRate,s=Math.max(R.shifMin,g*R.shif),h=g*R.ahl,t=Math.max(0,g-n-s-h),x=0,b=[[24000,.1],[8333,.25],[467667,.3],[300000,.325],[Infinity,.35]],r=t;
for(var i=0;i<b.length&&r>0;i++){var a=Math.min(r,b[i][0]);x+=a*b[i][1];r-=a}
var p=Math.max(0,x-R.relief);return{n:n,s:s,h:h,t:t,x:x,p:p,net:g-n-s-h-p}}
function calc(){var g=+$('#gross').value||0,o=paye(g);
$('#payeOut').innerHTML=[['NSSF',o.n],['SHIF',o.s],['Housing Levy',o.h],['Taxable pay',o.t],['Tax before relief',o.x],['Personal relief',-Math.min(R.relief,o.x)],['PAYE',o.p]].map(function(r){return '<div><span>'+r[0]+'</span><span>'+K(r[1])+'</span></div>'}).join('')+'<div class="net"><span>Take-home pay</span><span>'+K(o.net)+'</span></div>';
var a=+$('#vatAmt').value||0,m=$('#vatMode').value,ex=m==='add'?a:a/(1+R.vat),v=ex*R.vat;
$('#vatOut').innerHTML='<div><span>Amount without VAT</span><span>'+K(ex)+'</span></div><div><span>VAT at 16%</span><span>'+K(v)+'</span></div><div class="net"><span>Total with VAT</span><span>'+K(ex+v)+'</span></div>'}
['#gross','#vatAmt','#vatMode'].forEach(function(s){$(s).oninput=calc});calc();
document.querySelectorAll('[data-c]').forEach(function(b){b.onclick=function(){document.querySelectorAll('[data-c]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});$('#c-paye').hidden=b.dataset.c!=='paye';$('#c-vat').hidden=b.dataset.c!=='vat'}});

/* Demo data */
var clients=[['Mwangi Traders','Standard','20 Dec (PAYE)',0],['Kilimo Fresh Ltd','Premium','20 Dec (VAT)',48720],['Zawadi Boutique','Basic','30 Jun (Income tax)',0],['Safari Logistics','Premium','20 Dec (PAYE)',92800]];
var nextInvNum= 4;
var inv=[{n:'INV-0001',c:'Mwangi Traders',t:29000,p:true},{n:'INV-0002',c:'Kilimo Fresh Ltd',t:48720,p:false},{n:'INV-0003',c:'Safari Logistics',t:92800,p:false}];
var months=['Jun','Jul','Aug','Sep','Oct','Nov'],rev=[182000,214000,198000,246000,231000,268000];

/* Tabs */
var T=[['dash','Dashboard'],['inv','Invoices'],['pay','Pay'],['doc','Documents'],['book','Book'],['ai','Assistant'],['rem','Reminders'],['adm','Admin']];
$('#tabs').innerHTML=T.map(function(t,i){return '<button class="tab" role="tab" data-t="'+t[0]+'" aria-selected="'+(i==0)+'">'+t[1]+'</button>'}).join('');
function go(id){document.querySelectorAll('.tab').forEach(function(b){b.setAttribute('aria-selected',b.dataset.t===id)});document.querySelectorAll('[data-p]').forEach(function(p){p.hidden=p.dataset.p!==id});draw()}
document.querySelectorAll('.tab').forEach(function(b){b.onclick=function(){go(b.dataset.t)}});
$('#signin').onclick=function(){
  api('/api/data').then(function(d){
    clients=d.clients;
    inv=d.invoices;
    rules=d.reminderRules;
    bookings=d.appointments;
    $('#bookings').innerHTML=bookings.map(function(b){return '<li>'+b.service+' on '+b.date+' at '+b.time+' – confirmed</li>'}).join('');
    rr();
    draw();
  }).catch(function(){draw()});
  $('#login').hidden=true;$('#app').hidden=false;toast('Signed in');
};

/* Render */
function draw(){
var due=inv.filter(function(i){return!i.p}).reduce(function(a,i){return a+i.t},0),paid=inv.filter(function(i){return i.p}).reduce(function(a,i){return a+i.t},0);
$('#kpis').innerHTML=[['Paid this month',K(paid+268000)],['Waiting for payment',K(due)],['Open invoices',inv.filter(function(i){return!i.p}).length],['Next deadline','20 Dec – PAYE and VAT']].map(function(k){return '<div class="card kpi"><b>'+k[1]+'</b><span>'+k[0]+'</span></div>'}).join('');
var mx=Math.max.apply(null,rev),w=100/rev.length;
$('#chart').innerHTML='<svg viewBox="0 0 600 200" width="100%" role="img" aria-label="Bar chart of monthly money received">'+rev.map(function(v,i){var h=v/mx*150,x=i*100+20;return '<rect x="'+x+'" y="'+(170-h)+'" width="60" height="'+h+'" rx="4" fill="var(--acc)"/><text x="'+(x+30)+'" y="190" text-anchor="middle" font-size="13" fill="var(--mut)">'+months[i]+'</text><text x="'+(x+30)+'" y="'+(162-h)+'" text-anchor="middle" font-size="12" fill="var(--ink)">'+Math.round(v/1000)+'k</text>'}).join('')+'</svg>';
$('#iCl').innerHTML=clients.map(function(c){return '<option>'+c[0]+'</option>'}).join('');
$('#invT').innerHTML=inv.map(function(i){
  return '<tr><td>'+i.n+'</td><td>'+i.c+'</td><td>'+K(i.t)+'</td><td><span class="tag '+(i.p?'paid">Paid':'due">Unpaid')+'</span></td><td style="display:flex;gap:6px">'+(i.p?'':'<button class="btn ghost" data-pay="'+i.n+'">Pay</button><button class="btn ghost" data-edit="'+i.n+'">Edit</button>')+'<button class="btn ghost" data-del="'+i.n+'" style="color:#c0392b">Delete</button></td></tr>';
}).join('');

document.querySelectorAll('[data-pay]').forEach(function(b){b.onclick=function(){$('#pInv').value=b.dataset.pay;go('pay')}});

document.querySelectorAll('[data-edit]').forEach(function(b){
  b.onclick=function(){
    var item=inv.filter(function(i){return i.n===b.dataset.edit})[0];
    if(!item)return;
    var newClient=prompt('Edit client name for '+item.n+':',item.c);
    if(newClient===null)return;
    newClient=newClient.trim()||item.c;

    var newAmt=prompt('Enter new total amount (KSh) for '+item.n+' ('+newClient+'):',item.t);
    if(newAmt===null)return;
    var t=Math.round(Number(newAmt));
    if(!(t>0)){toast('Enter a valid positive amount');return}
    var addVat=confirm('Add 16% VAT on top of KSh '+t.toLocaleString('en-KE')+'?\n\nClick OK to add 16% VAT.\nClick Cancel to keep KSh '+t.toLocaleString('en-KE')+' as the exact total.');
    if(addVat)t=Math.round(t*(1+R.vat));

    api('/api/invoices/edit',{invoice:item.n,c:newClient,t:t}).then(function(updated){
      item.c=updated.c;item.t=updated.t;draw();toast(item.n+' updated to '+K(item.t));
    }).catch(function(){
      item.c=newClient;item.t=t;draw();toast(item.n+' updated (demo)');
    });
  };
});

document.querySelectorAll('[data-del]').forEach(function(b){
  b.onclick=function(){
    var id=b.dataset.del;
    if(!confirm('Delete invoice '+id+'?'))return;
    api('/api/invoices/delete',{invoice:id}).then(function(){
      inv=inv.filter(function(i){return i.n!==id});draw();toast(id+' deleted');
    }).catch(function(){
      inv=inv.filter(function(i){return i.n!==id});draw();toast(id+' deleted (demo)');
    });
  };
});

var sel=$('#pInv').value;$('#pInv').innerHTML=inv.filter(function(i){return!i.p}).map(function(i){return '<option value="'+i.n+'">'+i.n+' – '+i.c+' – '+K(i.t)+'</option>'}).join('')||'<option value="">No unpaid invoices</option>';if(sel)$('#pInv').value=sel;
$('#admK').innerHTML=[['Clients',clients.length],['Unpaid total',K(due)],['Bookings',bookings.length],['Documents received',nfiles]].map(function(k){return '<div class="card kpi"><b>'+k[1]+'</b><span>'+k[0]+'</span></div>'}).join('');
$('#admT').innerHTML=clients.map(function(c){return '<tr><td>'+c[0]+'</td><td>'+c[1]+'</td><td>'+c[2]+'</td><td>'+(c[3]?K(c[3]):'–')+'</td></tr>'}).join('')}
var bookings=[],nfiles=0;
$('#mkInv').onclick=function(){
  var a=+$('#iAmt').value||0,t=a*($('#iVat').checked?1+R.vat:1),c=$('#iCl').value;
  if(!(t>0)){toast('Enter an invoice amount');return}
  api('/api/invoices',{c:c,t:t}).then(function(created){
    inv.push(created);draw();toast('Invoice '+created.n+' saved to server');
  }).catch(function(){
    inv.push({n:'INV-'+('000'+(nextInvNum++)).slice(-4),c:c,t:t,p:false});draw();toast('Invoice created (demo)');
  });
};

/* M-Pesa (simulated) */
$('#stk').onclick=function(){var v=$('#pInv').value;if(!v){toast('No unpaid invoice to pay');return}
var it=inv.filter(function(i){return i.n===v})[0],m=$('#stkMsg'),b=$('#stk');b.disabled=true;m.textContent='Sending prompt to '+$('#pPh').value+'…';
function done(){
  inv.forEach(function(i){if(i.n===v)i.p=true});
  api('/api/invoices/pay',{invoice:v}).catch(function(){});
  m.textContent='Payment received.';b.disabled=false;draw();toast(v+' marked as paid');
}
api('/api/mpesa/stkpush',{phone:$('#pPh').value,amount:it.t,invoice:v}).then(function(){m.textContent='Prompt sent. Enter your M-Pesa PIN on your phone.';var n=0,t=setInterval(function(){n++;api('/api/mpesa/status/'+v).then(function(r){if(r.status==='paid'){clearInterval(t);done()}else if(r.status==='failed'||n>20){clearInterval(t);m.textContent='Payment was not completed. Please try again.';b.disabled=false}})},3000)}).catch(function(e){if(e.status&&e.status!==503){m.textContent=e.message;b.disabled=false;return}m.textContent='Demo mode: M-Pesa is not set up on the server. Simulating payment…';setTimeout(done,2200)})};

/* Documents */
$('#file').onchange=function(e){var l=$('#files');for(var i=0;i<e.target.files.length;i++){nfiles++;var li=document.createElement('li');li.textContent=e.target.files[i].name+' – received';l.appendChild(li)}draw()};
var cv=$('#sig'),cx=cv.getContext('2d'),dr=false,ink=false;cx.lineWidth=2.5;cx.lineCap='round';
function pt(e){var r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]}
cv.onpointerdown=function(e){dr=true;ink=true;cx.strokeStyle=getComputedStyle(document.body).color;var p=pt(e);cx.beginPath();cx.moveTo(p[0],p[1])};
cv.onpointermove=function(e){if(!dr)return;var p=pt(e);cx.lineTo(p[0],p[1]);cx.stroke()};
window.onpointerup=function(){dr=false};
$('#sigClr').onclick=function(){cx.clearRect(0,0,cv.width,cv.height);ink=false};
$('#sigOk').onclick=function(){if(!ink){toast('Draw your signature first');return}$('#signed').innerHTML='<p class="note">Signed on '+new Date().toLocaleString('en-KE')+'</p><img alt="Your saved signature" width="160" src="'+cv.toDataURL()+'">';toast('Document signed')};

/* Booking */
var sl='',st=['09:00','10:30','12:00','14:00','15:30'];
$('#slots').innerHTML=st.map(function(s){return '<button aria-pressed="false">'+s+'</button>'}).join('');
document.querySelectorAll('#slots button').forEach(function(b){b.onclick=function(){sl=b.textContent;document.querySelectorAll('#slots button').forEach(function(x){x.setAttribute('aria-pressed',x===b)})}});
$('#bDt').min=new Date().toISOString().slice(0,10);
$('#bk').onclick=function(){if(!$('#bDt').value||!sl){toast('Pick a date and a time');return}bookings.push(1);api('/api/appointments',{service:$('#bSv').value,date:$('#bDt').value,time:sl}).catch(function(){});var li=document.createElement('li');li.textContent=$('#bSv').value+' on '+$('#bDt').value+' at '+sl+' – confirmed';$('#bookings').appendChild(li);draw();toast('Appointment booked')};

/* Assistant (demo answers) */
var QA=[[/deadline|due|file|return/,'PAYE and VAT are due by the 20th of the following month. Individual income tax returns are due by 30 June.'],[/paye/,'PAYE is tax taken from salaries. Try the payroll calculator at the top of this page.'],[/vat/,'VAT is 16% for most goods and services. The VAT calculator is at the top of this page.'],[/document|bring|need/,'Bring your KRA PIN, bank and M-Pesa statements, sales and purchase receipts, and payslips.'],[/book|appointment/,'Open the Book tab, pick a date and a time, and confirm.']];
function ask(){var q=$('#q').value.trim();if(!q)return;var c=$('#chat');c.insertAdjacentHTML('beforeend','<div class="msg me"></div>');c.lastChild.textContent=q;var a='I am not sure about that yet. Book a call and an accountant will help.';QA.some(function(r){if(r[0].test(q.toLowerCase())){a=r[1];return true}});setTimeout(function(){c.insertAdjacentHTML('beforeend','<div class="msg"></div>');c.lastChild.textContent=a;c.scrollTop=c.scrollHeight},400);$('#q').value=''}
$('#ask').onclick=ask;$('#q').onkeydown=function(e){if(e.key==='Enter')ask()};

/* Reminders */
var rules=[['Invoice due in 3 days',true,true],['Invoice overdue',true,true],['Tax deadline in 7 days',true,false],['Appointment tomorrow',true,true]];
function rr(){$('#rules').innerHTML=rules.map(function(r,i){return '<div style="display:flex;gap:14px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><span style="flex:1">'+r[0]+'</span><label style="margin:0"><input type="checkbox" style="width:auto" data-r="'+i+'e" '+(r[1]?'checked':'')+'> Email</label><label style="margin:0"><input type="checkbox" style="width:auto" data-r="'+i+'s" '+(r[2]?'checked':'')+'> SMS</label></div>'}).join('');
document.querySelectorAll('[data-r]').forEach(function(c){c.onchange=function(){
  var i=+c.dataset.r.slice(0,-1);
  rules[i][c.dataset.r.slice(-1)==='e'?1:2]=c.checked;
  api('/api/reminders',{rules:rules}).then(function(){toast('Reminder saved')}).catch(function(){toast('Reminder updated')});
}})}
rr();$('#prev').textContent='Hello Mwangi Traders, invoice INV-0002 for KSh 48,720 is due in 3 days. Pay with M-Pesa in your portal.';

/* Consultation form */
$('#cGo').onclick=function(){var n=$('#cN').value.trim(),p=$('#cP').value.trim();if(!n||!p){toast('Add your name and phone');return}
api('/api/consult',{name:n,phone:p,business:$('#cB').value,service:$('#cS').value,town:$('#cT').value,time:$('#cD').value}).then(function(){toast('Thanks '+n+'. We will call you soon.')}).catch(function(e){toast(e.status?e.message:'Saved in demo mode. Server not running.')})};
/* WhatsApp: number comes from the server (.env) */
api('/api/config').then(function(c){document.querySelectorAll('.wa-link').forEach(function(a){a.href='https://wa.me/'+c.whatsapp+'?text='+encodeURIComponent(c.message)})}).catch(function(){});