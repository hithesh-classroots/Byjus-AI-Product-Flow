/* Content Canvas 2.5.0 · the router: a need in, ranked Canvas candidates out, or a refusal with its reason. Every
   decision is data (components/routes.json), written in predicates.js over {need, values, offer, interaction, script}:
   serves names the candidates for a maths model or an idea, bind turns the need's numbers into a component's values,
   ContentCanvas.validate and the component's limits (limits.json) refuse what canvas.js would refuse, require rules strike
   a candidate out, prefer and avoid rules move its score, refuse rules put the need out of coverage with the component
   ask (a require with drop strikes only the value it names, such as an interaction the candidate's variant lacks: route:interaction-on-variant),
   and layout rules pick the board. No clock, no randomness, no I/O: the same need gives the same answer.
   toBoard(need, choice) turns a choice into a board spec skeleton (board.schema.json) that a model fills with lines.
   A need that names a visual model (need.visual) is routed to that model's board (reference/boards/visual-models/, given to
   catalogue as boards): the visual model alone is enough (its maths model is the first it stands for), the board's components
   are served with the board's values (the need's numbers bound over them, when it gives any), its own interaction plays unless the need's asks name another, the rule
   route:visual-model-board prefers them, and the answer names the board (board: board-spec:<key>).
   A need that names a widget (need.widget: widget:question-and-answer, widget:story-scene, widget:claim-and-judge) is routed to
   that widget's board (reference/boards/widgets/, source.widget): the answer is the widget (choice.offer), its layout and its board
   (route:widget-board), and toBoard gives the widget's board as the skeleton a model fills: its components, slots and moves kept,
   its lines and claim the model's to write. A widget may keep several boards, one per model or story object it takes (the model in its
   model slot): need.object (a component id: variant:story.road) or need.visual (a visual model, whose board names its component) picks
   the one built on it, and the answer names it (object, board); a need that names neither gets the widget's own board (the one keyed
   as the widget is named); one that names an object the widget takes on no board is refused with what it takes.
   A learner choosing an answer on a wide model (a number line, a strip, a bar, a road) takes P05, the layout of widget:question-and-answer
   (route:layout-question-on-wide-model), and a parts line drawn there takes its wide frame. */
(function(global){'use strict';
 const P=()=>global.ContentCanvasPredicates||(typeof require==='function'?require('./predicates.js'):null);
 const INFO=['info:context','info:explanation','info:instruction'],MOMENTS=['moment:introduce','moment:model','moment:try','moment:check'];
 function normal(need,R){const n=JSON.parse(JSON.stringify(need||{}));n.gives=[].concat(n.gives||[]);n.items=[].concat(n.items||[]);n.asks=[].concat(n.asks||[]);n.numbers=n.numbers||{};
  if(!n.band&&n.grade){const b=R.bands.find(([lo,hi])=>n.grade>=lo&&n.grade<=hi);if(b)n.band=b[2]}n.byGiven=n.by!==undefined;n.by=n.by||(n.moment==='moment:try'||n.moment==='moment:check'?'by:learner':'by:app');n.form=n.form||'form:steps';
  // how many pieces of each information role the intent has (need.roles.context, .explanation, .instruction): what layout rules read
  n.roles={context:0,explanation:0,instruction:0};for(const x of n.items)if(x&&INFO.includes(x.role))n.roles[x.role.slice(5)]++;
  // the models drawn: the need's own, and one more for each explanation piece with numbers of its own (two fractions compared)
  n.roles.models=1+n.items.filter(x=>x?.role==='info:explanation'&&x.numbers&&typeof x.numbers==='object').length;
   // what a slide's words are (S2, 14 Dec 2026): a piece may say it is the slide's title (as: title, info:context) or the definition the model
   // shows (as: definition, info:explanation); the slide layout rules read how many of each (need.pieces.title, .definition)
   n.pieces={title:0,definition:0};for(const x of n.items)if(x&&(x.as==='title'||x.as==='definition'))n.pieces[x.as]++;return n}
 const kindOf=(id,V)=>{const out=new Set([id]);let frontier=[id];for(let i=0;i<4&&frontier.length;i++){frontier=frontier.flatMap(x=>(V?.get(x)?.kindOf)||[]).filter(x=>!out.has(x));frontier.forEach(x=>out.add(x))}return out};
 function route(need,cat){
  const R=cat.routes,W=cat.components,C=cat.C,Pr=P(),n=normal(need,R),V=cat.terms,trace=[],refused=[];
  // the intent's pieces (need.items: {role, text, about}) and its moment (need.moment), 12 Dec 2026: named right or refused
  {const bad=n.items.findIndex(x=>!x||typeof x!=='object'||!INFO.includes(x.role));if(bad>=0)return{need:n,refusal:{rule:'need:items',reason:'need.items['+bad+'] has no information role',fix:'Give each item role: '+INFO.join(', ')+'.'},candidates:[],refused,trace:['need:items']};
   if(n.moment!==undefined&&!MOMENTS.includes(n.moment))return{need:n,refusal:{rule:'need:moment',reason:n.moment+' is not a teaching moment',fix:'Write moment: '+MOMENTS.join(', ')+'.'},candidates:[],refused,trace:['need:moment']};
   // the moment decides who acts: introduce and model are the app's, try and check the learner's; a by that says otherwise is refused
   if(n.moment&&n.byGiven){const want=n.moment==='moment:try'||n.moment==='moment:check'?'by:learner':'by:app';if(n.by!==want)return{need:n,refusal:{rule:'need:moment',reason:n.moment+' is played '+want+', and the need says '+n.by,fix:'Leave by out (the moment decides it), or name the moment the board is for.'},candidates:[],refused,trace:['need:moment']}}}
  // a widget: its board, whole (11 Dec 2026, Mahesh's review): the widget is the answer, not a component in it
  if(n.widget){const all=cat.widgetBoards?.[n.widget]||[];if(!all.length)return{need:n,refusal:{reason:'No widget board is '+n.widget,fix:'Name a widget Canvas has: '+Object.keys(cat.widgets||{}).join(', ')+'.'},candidates:[],refused,trace};
   // the object the board is built on: the need's (object), or its visual model's component; none named, the widget's own board
   const objOf=b=>(b.components.find(w=>w.slot==='model')||{}).component,vb=n.visual?cat.boards?.[n.visual]:null,want=n.object?[n.object]:vb?vb.components.map(w=>w.component):null;
   // several examples on one object (an integer line and a parts line, both number-line · point): the one need.board names, else the first the widget's term lists (realisedBy)
   const order=(V?.get(n.widget)?.realisedBy||[]).map(x=>x.slice(11)),byOrder=l=>l.slice().sort((a,b)=>(order.indexOf(a.key)+1||99)-(order.indexOf(b.key)+1||99)),named=n.board?all.find(b=>'board-spec:'+b.key===n.board):null;
   if(n.board&&!named)return{need:n,refusal:{rule:'route:widget-board',reason:n.widget+' has no reference board '+n.board,fix:'Name one of its boards: '+all.map(b=>'board-spec:'+b.key).join(', ')+', or leave board out.'},candidates:[],refused,trace:['route:widget-board']};
   let wb=named||(want?byOrder(all).find(b=>want.includes(objOf(b))):cat.widgets[n.widget]),built=null;
   // open widgets (13 Dec 2026, seat test 3, W1): an object no reference board is built on is taken when it fits the widget's model slot, by the slot's
   // shape and limits; the widget's own board is built around it (route:widget-open). Its reference boards stay examples, not the list it may take
   if(!wb){const obj=n.object||(vb?vb.components.find(w=>w.slot==='model'||w.slot==='models')?.component||vb.components[0]?.component:null);const o=openWidget(n,obj,vb,cat);
    if(o.refusal)return{need:n,refusal:o.refusal,candidates:[],refused,trace:['route:widget-open']};wb=o.board;built=o}
   const choice={offer:n.widget,type:'widget',widget:n.widget,layout:wb.layout,score:0,rank:1,because:built?['route:widget-open']:['route:widget-board'],limits:built?built.limits:[],values:built?built.values:{},board:'board-spec:'+(built?built.from:wb.key),...(objOf(wb)?{object:objOf(wb)}:{}),...(built?{built:true,scale:built.scale,...(built.dropped.length?{dropped:built.dropped}:{})}:{})};
   // the widget's board rides with the answer (not enumerable: the answer itself stays the plain data it was), for toBoard
   return Object.defineProperty({need:n,choice,candidates:[choice],refused,tie:false,trace:[choice.because[0]],widget:n.widget,board:choice.board},'_widgets',{value:{...cat.widgets,[n.widget]:wb}})}
  // a visual model: its board, and its maths model when the need names none
  const board=n.visual?cat.boards?.[n.visual]||null:null;if(n.visual&&!n.model){let t=V?.get(n.visual);while(t&&!t.standsFor?.length&&t.parent)t=V.get(t.parent);if(t?.standsFor?.length)n.model=t.standsFor[0]}
  const onBoard=board?board.components.map(w=>w.component):[],boardActs=board?[...new Set((board.steps||[]).flatMap(st=>(st.do||[]).filter(a=>a.interaction).map(a=>a.interaction)))]:[];
  if(!n.model&&!n.idea)return{need:n,refusal:{reason:'A need names a maths model (need.model) or an idea (need.idea)',fix:'Add model: maths-model:* or idea: idea:*.'},candidates:[],refused,trace};
  for(const r of R.refuse){if(Pr.test(r.when,{need:n})===true)return{need:n,refusal:{rule:r.id,reason:r.says,ask:r.ask,fix:'Raise or follow '+r.ask+'; until Canvas has it, this question is out of coverage.'},candidates:[],refused,trace:[r.id]}}
  const models=n.model?kindOf(n.model,V):new Set(),cands=[];
  // a need that names an idea is served by what serves that idea; the maths model ranks them (and serves alone when no component serves the idea)
  // and when some of those also serve the need's maths model, by those alone
  const ideaServed=!!n.idea&&R.serves.some(s=>s.ideas.includes(n.idea)),both=ideaServed&&R.serves.some(s=>s.ideas.includes(n.idea)&&s.models.some(m=>models.has(m)));
  R.serves.forEach((s,order)=>{const byModel=s.models.some(m=>models.has(m)),byIdea=n.idea&&s.ideas.includes(n.idea),byVisual=onBoard.includes(s.offer);if(!byVisual&&(ideaServed?!byIdea||(both&&!byModel):!byModel))return;
   const def=W.components[s.offer];if(!def)return;
   const values=byVisual?{...(board.components.find(w=>w.component===s.offer).values||{})}:{};for(const[k,e]of Object.entries(byVisual&&!Object.keys(n.numbers).length?{}:s.bind||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null)values[k]=v}
   for(const b of s.bindIf||[])if((Object.keys(values).length||b.bind)&&Pr.test(b.when,{need:n,numbers:n.numbers})===true){Object.assign(values,b.values||{});for(const[k,e]of Object.entries(b.bind||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null)values[k]=v}}   // values a predicate over the need sets (bindIf)
   const goal={};for(const[k,e]of Object.entries(s.goal||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(Number.isInteger(v))goal[k]=v}
   // what plays: a learnerIf or appIf that holds, else the interaction the need's asks name, else (for the app, on a model's board) the board's own, else the component's default
   const asked=m=>m?.[n.asks.find(a=>m[a])],own=byVisual&&n.by!=='by:learner'?boardActs.find(a=>a.startsWith('interaction:'+def.type+'.')):undefined,map=n.by==='by:learner'?s.learner:s.app;const when=((n.by==='by:learner'?s.learnerIf:s.appIf)||[]).find(b=>Pr.test(b.when,{need:n,numbers:n.numbers})===true);   // learnerIf, appIf: the interaction a predicate over the need picks (a verb, an ask with its answer, pieces given), before the map by ask
   const interaction=when?when.interaction:asked(map)||own||map?.['*'];
   // a learnerIf or appIf may carry args (bound over {need, numbers}, as bind), the values the app starts from (start) and what it plays after (after: names, or {interaction, args})
   const bindArgs=o=>{const a={};for(const[k,e]of Object.entries(o||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null)a[k]=v}return a},args=when?.args?bindArgs(when.args):null,start=when?.start||s.start,after=(when?.after||s.after||[]).map(x=>typeof x==='string'?x:{interaction:x.interaction,args:bindArgs(x.args)});
   const script=s.scripts?.[n.idea];
   // builds: each given the board builds on screen (the user's rule: start from the single whole). The model opens on the build's start values and an app step
   // plays its interaction with args bound from the need; a build whose args are not all given, or that gives what the start already shows, is left out
   const builds=[],buildStart={};for(const b of s.builds||[]){const args={};let ok=true;for(const[k,e]of Object.entries(b.args||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v===undefined||v===null)ok=false;else args[k]=v}
    if(ok&&Object.entries(args).some(([k,v])=>b.start?.[k]!==v)){builds.push({interaction:b.interaction,args});Object.assign(buildStart,b.start||{})}}
   cands.push({offer:s.offer,type:def.type,variant:def.variant,order,score:(byModel&&s.models[0]===n.model?10:byModel?7:0)+(byIdea?5:0),because:[byModel?'serves '+[...models].filter(m=>s.models.includes(m)).join(', '):'',byIdea?'serves '+n.idea:'',byVisual?'draws '+n.visual+' (board-spec:'+board.key+')':''].filter(Boolean),values,interaction,script,limits:def.limits,bind:s.bind||{},ask:s.ask,...(byVisual?{board:'board-spec:'+board.key}:{}),...(Object.keys(goal).length?{goal}:{}),...(start?{start}:{}),...(args&&Object.keys(args).length?{args}:{}),...(builds.length?{builds,buildStart}:{}),...(n.by!=='by:learner'&&after.length?{after}:{})})});
  if(!cands.length)return{need:n,refusal:{reason:'No Canvas component serves '+(n.model||n.idea),fix:'Route it to a maths model or idea routes.json serves, or raise a component ask.'},candidates:[],refused,trace};
  const out=[];
  const qs=v=>v==='?'?1:Array.isArray(v)?v.reduce((a,x)=>a+qs(x),0):v&&typeof v==='object'?Object.values(v).reduce((a,x)=>a+qs(x),0):0,unknowns=v=>qs(v||{})+(Number.isInteger(v?.unknownIndex)&&v.unknownIndex>=0?1:0);   // the ? a model draws (C3: a typed answer goes there)
  for(const c of cands){const subject={need:n,values:c.values,unknowns:unknowns(c.values),offer:c.offer,interaction:c.interaction,interactions:(W.components[c.offer].interactions||[]).map(x=>x.id),script:c.script,board:{key:board?.key,components:onBoard,interactions:boardActs}};let drawn;
   if(Object.keys(c.bind).length&&Object.keys(n.numbers).length&&!Object.keys(c.values).length){refused.push({offer:c.offer,reason:'none of its values come from the need\'s numbers ('+Object.keys(n.numbers).join(', ')+')',rule:'route:numbers-bind'});continue}
   try{drawn=C.validate({type:c.type,variant:c.variant,values:c.values})}catch(e){const lim=c.limits.map(id=>cat.rules[id]).find(r=>r.refusal&&e.message.includes(r.refusal)),m=e.message.match(/^Invalid ([a-z-]+)\.(\w+)$/),f=m&&W.components[c.offer].params[m[2]];
    refused.push({offer:c.offer,reason:f?m[2]+' = '+JSON.stringify(c.values[m[2]])+(f.minimum!==undefined?' is past its range, '+f.minimum+' to '+f.maximum:' is not '+(f.type==='array'?'a list':'a'+(/^[aeiou]/.test(String(f.type))?'n ':' ')+f.type)+(f.description?': '+f.description:'')):'canvas.js refuses it: '+e.message,limit:lim?.id,param:f?f.$id:undefined,ask:c.ask});continue}
   const broke=c.limits.map(id=>cat.rules[id]).find(r=>r.assert&&Pr.test(r.assert,drawn.values)===false);if(broke){refused.push({offer:c.offer,reason:broke.says,limit:broke.id,ask:c.ask});continue}
   let out_=false;
   for(const r of R.rules){if(!(r.on.includes('*')||r.on.includes(c.offer)))continue;if(r.when!==undefined&&Pr.test(r.when,subject)!==true)continue;
    // a require that fails strikes the candidate; one with drop strikes only the value it names (an interaction its variant lacks), and the candidate stays
    if(r.kind==='require'){if(Pr.test(r.test,subject)===false){if(r.drop){c.because.push(r.id+' (drops '+c[r.drop]+')');delete c[r.drop];delete subject[r.drop];continue}refused.push({offer:c.offer,reason:r.says,rule:r.id});out_=true;break}c.because.push(r.id)}
    else if(r.kind==='prefer'){c.score+=r.score;if(r.score)c.because.push(r.id+' (+'+r.score+')')}
    else if(r.kind==='avoid'){c.score-=r.score;c.because.push(r.id+' (-'+r.score+')')}}
   if(out_)continue;
   const lay=R.layouts.find(l=>Pr.test(l.when,subject)===true);c.layout=lay.offer;c.because.push(lay.id);
   // a layout may set values its slot needs (P05's model slot: a parts line on its wide frame), where they apply and canvas.js takes them
   if(lay.set&&Pr.test(lay.set.when,subject)===true){const v={...drawn.values,...lay.set.values};try{drawn=C.validate({type:c.type,variant:c.variant,values:v})}catch(e){}}
   // an answer that is not the model itself is keyed on its own part (answers): its args bound from the need's numbers
   const an=n.by==='by:learner'&&R.answers?.[n.answer];if(an){const args={};for(const[k,e]of Object.entries(an.args||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null)args[k]=v}for(const[k,v]of Object.entries(an.model||{}))if(W.components[c.offer].params[k])drawn.values[k]=v;   // the model hides what would give the answer away
    const inPlace=!!an.inPlace&&unknowns(drawn.values)>0,vals={...(an.values||{})};if(an.offer==='variant:control.numpad'&&Number.isFinite(args.number)){vals.digits=String(args.number).length;vals.answer=String(args.number)}
    c.answer={offer:an.offer,slot:an.slot,values:vals,args,...(inPlace?{inPlace:true}:{})};c.because.push(an.id+(inPlace?' (in place, on the ?)':''))}c.values=drawn.values;delete c.order_;out.push(c)}
  out.sort((a,b)=>b.score-a.score||a.order-b.order);out.forEach((c,i)=>c.rank=i+1);
  if(!out.length){const asks=[...new Set(refused.map(r=>r.ask).filter(Boolean))];return{need:n,refusal:{reason:'Every component that serves it is refused: '+refused.map(r=>r.offer.slice(8)+' ('+(r.limit||r.param||r.rule||'canvas.js')+': '+r.reason+')').join('; '),...(asks.length?{ask:asks[0],asks}:{}),fix:asks.length?'Raise or follow '+asks.join(', ')+'; or bring the numbers inside the limits named.':'Bring the numbers inside the limits named, or raise a component ask.'},candidates:[],refused,trace}}
  const tie=out.length>1&&out[0].score===out[1].score;
  // each further model (an explanation piece with its own numbers) routed as a need of its own, its model the piece's about (a maths
  // model) or the need's; one that Canvas refuses refuses the need
  const more=[];if(out[0]&&n.roles.models>1)for(const[i,x]of n.items.entries()){if(x?.role!=='info:explanation'||!x.numbers||typeof x.numbers!=='object')continue;
   const sn={...need,items:[],numbers:x.numbers,...(String(x.about||'').startsWith('maths-model:')?{model:x.about}:{})};delete sn.moment;const sr=route(sn,cat);
   if(!sr.choice)return{need:n,refusal:{rule:'need:items',reason:'need.items['+i+'], a further model, is refused: '+(sr.refusal?.reason||'no candidate'),fix:'Give it numbers Canvas draws, or leave its numbers out.'},candidates:[],refused,trace:['need:items']};
   more.push({offer:sr.choice.offer,values:sr.choice.values,item:i})}
  // the layouts ride with the answer (not enumerable, as a widget's board does), for toBoard to place the intent's words by slot role
  return Object.defineProperty(Object.defineProperty(Object.defineProperty({need:n,choice:out[0],candidates:out,refused,tie,trace,...(board?{board:'board-spec:'+board.key}:{})},'_layouts',{value:W.layouts}),'_fills',{value:R.fills||[]}),'_more',{value:more})
 }
 // a widget's model slot holds a model or a story object (by its plan group): never an answer control, words or lines of working
 const SLOT_HOLDS=new Set(['number','fractions','story','shape','data','algebra']),SLOT_NOT=new Set(['working']);
 // the widget's own board built around an object it has no reference board on: the object in the model slot, with the need's numbers bound over it
 // (as the object's serve binds them; a visual model's board gives its values), every act on the old model that this object cannot take left out
 // (its interactions, its updates, moves on parts it does not draw), the rest kept. Refused only with the slot limit the object breaks: what the slot
 // holds (a model or a story object), and the slot's fit (its least text at the board's minimum, as board.js estimates it)
 function openWidget(n,obj,vb,cat){const W=cat.components,Pr=P(),rule='route:widget-open',base=cat.widgets[n.widget],def=W.components[obj],L=W.layouts[base.layout],box=L?.slots?.model?.box;
  if(!def)return{refusal:{rule,reason:'No component '+obj+': '+n.widget+' takes a component id in need.object',fix:'Name a variant: id from content-canvas.needs.json (a widget\'s takes, a maths model\'s servedBy).'}};
  const grp=cat.groupOf?.[obj];if(!grp||!SLOT_HOLDS.has(grp)||SLOT_NOT.has(def.type))return{refusal:{rule,limit:'slot:model',reason:n.widget+'\'s model slot ('+base.layout+') holds a model or a story object, the picture the question is about: '+obj+' is '+(SLOT_NOT.has(def.type)?'lines of working':grp==='answer'?'an answer control':grp==='text'?'words on the board':'not a model')+(grp==='answer'||grp==='text'?' (its slots are the stem and the list)':''),fix:'Name a model or a story object for need.object (a number line, a fraction bar or chart, a counting collection, a story object...).'}};
  const serve=cat.routes.serves.find(x=>x.offer===obj),values={};
  if(vb){Object.assign(values,(vb.components.find(w=>w.component===obj)||{}).values||{})}
  if(serve&&Object.keys(n.numbers).length){for(const[k,e]of Object.entries(serve.bind||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null&&def.params[k])values[k]=v}
   for(const b of serve.bindIf||[])if(Pr.test(b.when,{need:n,numbers:n.numbers})===true){for(const[k,v]of Object.entries(b.values||{}))if(def.params[k])values[k]=v;for(const[k,e]of Object.entries(b.bind||{})){const v=Pr.value(e,{need:n,numbers:n.numbers});if(v!==undefined&&v!==null&&def.params[k])values[k]=v}}}
  // a wide model on P05 takes its wide frame, as route:layout-question-on-wide-model sets it
  if(base.layout==='layout:P05'&&def.params.frame&&def.params.frame.enum?.includes('wide'))values.frame='wide';
  let drawn;try{drawn=cat.C.validate({type:def.type,variant:def.variant,values})}catch(e){const lim=(def.limits||[]).map(id=>cat.rules[id]).find(r=>r?.refusal&&e.message.includes(r.refusal));return{refusal:{rule,limit:lim?.id,reason:'canvas.js refuses '+obj+' with these values: '+e.message,fix:'Bring the need\'s numbers inside '+obj+'\'s limits'+(lim?' ('+lim.id+')':'')+'.'}}}
  const sp=(cat.C.space?(()=>{try{return cat.C.space(drawn)}catch(e){return null}})():null)||def.space,min=cat.fit?.minText||12;
  const scale=box&&sp?.width?Math.min(box[2]/sp.width,box[3]/sp.height):1;
  if(scale*12<min)return{refusal:{rule,limit:'slot:model',reason:n.widget+'\'s model slot ('+base.layout+', '+Math.round(box[2])+' x '+Math.round(box[3])+') draws '+obj+' ('+sp.width+' x '+sp.height+') at '+scale.toFixed(2)+' of its size: its labels would be '+(12*scale).toFixed(1)+' on the board, under the '+min+' minimum',fix:'Give it values that draw it smaller, or route the need to a widget (or layout) whose model slot is at least '+Math.ceil(sp.width*min/12)+' x '+Math.ceil(sp.height*min/12)+'.'}};
  // the board: the widget's own, the object in its model slot
  const b=JSON.parse(JSON.stringify(base)),mw=b.components.find(w=>w.slot==='model'),oldId=mw.id,old=W.components[mw.component],dropped=[];
  mw.component=obj;mw.values=values;delete mw.hiddenParts;b.key=base.key+'--'+obj.slice(8).replace('.','-');b.source={...b.source,builtOn:obj,from:'board-spec:'+base.key};
  const keep=(a,where)=>{if(a.component!==oldId)return true;const ok=a.state!==undefined&&!a.interaction&&!a.update&&!a.move||a.hide!==undefined&&!a.move||a.move&&a.part&&[].concat(a.part).every(p=>def.parts?.[p]||['copy','note','end-line','focus-frame','tool'].includes(p))&&!a.index?.where;
   if(!ok)dropped.push(where+': '+(a.interaction||a.move||(a.update?'update':'act')));return ok};
  for(const st of b.steps||[]){for(const k of['do'])if(st[k])st[k]=st[k].filter(a=>keep(a,st.id));for(const k of['afterRight','afterWrong'])if(st[k]?.do)st[k].do=st[k].do.filter(a=>keep(a,st.id+'.'+k));if(st.expect?.demonstrate?.do)st.expect.demonstrate.do=st.expect.demonstrate.do.filter(a=>keep(a,st.id+'.demonstrate'))}
  // an app step left with nothing to do on the board is the model's to fill: it stays, its do the object's own (or a state that shows it)
  for(const st of b.steps||[])if(st.by==='by:app'&&st.do&&!st.do.length)st.do=[{component:oldId,state:'default'}];
  return{board:b,from:base.key,values:drawn.values,scale:+scale.toFixed(3),limits:def.limits||[],dropped}}
 // a board spec skeleton from a choice: the component in its slot with its values, and steps by form; a model writes the lines
 function toBoard(result,{key='need',claim='',lines={},scripts={},widgets,cat}={}){const c=result.choice;if(!c)return null;const n=result.need;claim=claim||n.claim||'';   // the board's one claim (applet-design-19): the need carries it
  // a widget's board as the skeleton: what it draws and how it moves kept, every line, the claim and the header the model's to write (lines by step id)
  if(c.widget){const wb=(widgets||result._widgets)?.[c.widget];if(!wb)return null;const b=JSON.parse(JSON.stringify(wb));delete b.title;for(const z of['header','footer'])if(b[z]!==undefined)b[z]='';
   const clear=x=>{if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(clear);return}for(const[k,v]of Object.entries(x)){if(k==='line'&&typeof v==='string')x[k]='';else clear(v)}};
   for(const st of b.steps||[]){clear(st);if(lines[st.id]!==undefined)st.line=lines[st.id]}
   return{...b,key,claim,source:{need:n,board:c.board,widget:c.widget}}}let W2=null;const LS=(cat?.components?.layouts||result._layouts)?.[c.layout]?.slots||null,mslot=!LS||LS.model?'model':Object.keys(LS).find(k=>LS[k].info==='info:explanation')||'model';const W={id:'model',slot:mslot,component:c.offer,role:'info:explanation',focus:true,values:{...c.values,...(c.interaction&&n.by!=='by:learner'?c.start||{}:{}),...(c.buildStart||{})}};
  const steps=[],OPT=[];const say=(id,d)=>lines[id]??d;
  // several pictures to choose from (S04, S05): the component once per picture, choosable as a whole (the learner taps the picture), its letter under it, sized to its slot (230 on S04, 165 on S05) when it takes a width, and drawn as a collection in columns (a width belongs to one)
  if(n.gives.includes('gives:several-pictures')&&/^layout:S0[45]$/.test(c.layout)){const k=c.layout==='layout:S05'?4:3,L='ABCD'.slice(0,k).split(''),comps=[];
   L.forEach((x,i)=>{comps.push({id:'pic-'+x.toLowerCase(),slot:'model-'+(i+1),component:c.offer,values:{...W.values,...('width' in W.values?{width:k===4?165:230}:{}),...('arrange' in W.values?{arrange:'columns',fit:'arrangement'}:{})},choosable:'Picture '+x});});
   steps.push({id:'look',by:'by:app',stage:'stage:comprehend',line:say('look','')});
   if(n.by==='by:learner'){const ri=n.numbers.right;steps.push({id:'answer',by:'by:learner',stage:'stage:compute',line:say('answer',''),expect:{answer:'answer:choose',...(Number.isInteger(ri)&&ri>=0&&ri<k?{right:{'==':['component',{lit:'pic-'+L[ri].toLowerCase()}]},demonstrate:{line:say('demonstrate','Picture '+L[ri]+'.')}}:{})}})} // rung 2: the tutor names the right picture
   return{canvas:'2.5.0',key,band:n.band||'band:middle',kind:'board-kind:practice',layout:c.layout,form:n.form,claim,source:{need:n},components:comps,text:[...L.map((x,i)=>({slot:'control-'+(i+1),text:x,id:'letter-'+x.toLowerCase(),class:'cc-picture-letter'})),{slot:'label',text:'',id:'result'}],steps}}
  const sc=c.script&&scripts[c.script.slice(7)];
  if(c.script&&!sc)return null;
  if(sc)sc.steps.forEach((st,i)=>steps.push({id:st.id,by:'by:app',stage:i?'stage:compute':'stage:comprehend',line:say(st.id,sc.dialogue?.[st.id]?sc.dialogue[st.id]+'.':''),do:[{component:'model',interaction:'interaction:working.step',args:{id:st.id,ops:st.ops}}]}));
  else{steps.push({id:'look',by:'by:app',stage:'stage:comprehend',line:say('look',''),do:[{component:'model',state:'emphasis'}]});
   (c.builds||[]).forEach((b,i)=>steps.push({id:'build-'+(i+1),by:'by:app',stage:'stage:comprehend',line:say('build-'+(i+1),''),do:[...(i?[]:[{component:'model',state:'default'}]),{component:'model',interaction:b.interaction,args:b.args}]}));
   if(c.answer&&n.by==='by:learner'){const a=c.answer;W2={id:'answer',slot:a.inPlace?W.slot:a.slot,component:a.offer,...(a.inPlace?{inPlace:{component:'model'}}:{}),role:'info:instruction',values:a.values};   // in place: on the model's ?, in its slot (C3)
    const fills=a.offer==='variant:control.fraction-pad';   // a number pad has no fill: a video lands the right value on the ? instead
    steps.push({id:'answer',by:'by:learner',stage:'stage:compute',line:say('answer',''),expect:{answer:n.answer,component:'answer',right:{all:Object.entries(a.args).map(([k,v])=>({'==':['args.'+k,v]}))},...(fills?{play:{component:'answer',interaction:'interaction:control.fill',args:a.args}}:a.inPlace&&a.values.answer?{demonstrate:{line:say('demonstrate','It is '+a.values.answer+'.')}}:{})}})}   // rung 2 on a pad in place: the tutor says it and the value lands on the ?
   // a choice is a row of option cards under the board (applet-play-29, 14 Dec 2026): unlettered Canvas options in the layout's option row,
   // labelled from numbers.options (left blank for the seat to write), right when the card at numbers.right is picked; the picked value
   // travels into the stem's ? when the need writes its working (numbers.expression), and the cards leave. The model stays the picture
   // the question is about, at rest in its emphasis frame (the part the choice is about is ringed by the look step)
   else if(n.answer==='answer:choose'&&n.by==='by:learner'&&LS?.list){const os=Array.isArray(n.numbers?.options)&&n.numbers.options.length?n.numbers.options:['','',''],ri=n.numbers?.right;
    // the picture never says the answer the cards ask for: its own readout of the value is off (a point's label, a bar's count)
    for(const k of['valueLabel','count'])if(k in W.values)W.values[k]=false;
    os.forEach((o,i)=>OPT.push({id:'opt-'+(i+1),slot:'list',component:'variant:control.option',role:'info:instruction',values:{label:String(o)}}));
    const ex=Array.isArray(n.numbers?.expression)&&LS.stem?n.numbers.expression.map(String):null;if(ex)OPT.push({id:'work',slot:'stem',component:'variant:content.expression',values:{items:ex}});   // no role: the question's own working, written where the answer goes (the widget board's stem names none)
    const ok=Number.isInteger(ri)&&ri>=0&&ri<os.length?'opt-'+(ri+1):null;
    steps.push({id:'answer',by:'by:learner',stage:'stage:compute',line:say('answer',''),expect:{answer:'answer:choose',...(ok?{right:{'==':['component',{lit:ok}]},demonstrate:{line:say('demonstrate',''),do:[{component:ok,move:'move:targetState',part:'choice',args:{state:'revealed'}}]}}:{})},
     ...(ok?{afterRight:{line:say('right',''),do:[...(ex?[{component:ok,move:'move:fillUnknown',part:'choice',args:{to:{component:'work'}}}]:[]),...os.map((_,i)=>({component:'opt-'+(i+1),hide:true}))]},afterWrong:{after:'after-wrong:reply',line:say('wrong','')}}:{})})}
   else if(c.interaction&&n.by==='by:learner')steps.push({id:'answer',by:'by:learner',stage:'stage:compute',line:say('answer',''),expect:{answer:n.answer||'answer:on-model',component:'model',interaction:c.interaction,...(c.goal?{until:{all:Object.entries(c.goal).map(([k,v])=>({'==':[{len:'values.'+k},v]}))}}:{})}});
   // shading shown by the app shades the need's own parts, one act a part, from an unshaded whole (the interaction shades one part a call;
   // played bare it shaded its sample's parts, not the need's: two middle cells for three quarters)
   else if(c.interaction==='interaction:fraction.shade'&&!c.args&&n.moment!=='moment:introduce'&&Number.isInteger(n.numbers?.numerator)&&n.numbers.numerator>0){Object.assign(W.values,{numerator:0,shadeable:true});
    steps.push({id:'show',by:'by:app',stage:'stage:compute',line:say('show',''),do:[{component:'model',state:'default'},...Array.from({length:n.numbers.numerator},(_,i)=>({component:'model',interaction:c.interaction,args:{part:i,on:'on'}}))]})}
   else if(c.interaction&&n.moment!=='moment:introduce')steps.push({id:'show',by:'by:app',stage:'stage:compute',line:say('show',''),do:[{component:'model',state:'default'},{component:'model',interaction:c.interaction,...(c.args?{args:c.args}:{})},...(c.after||[]).map(i=>typeof i==='string'?{component:'model',interaction:i}:{component:'model',interaction:i.interaction,...(Object.keys(i.args).length?{args:i.args}:{})})]})}
  // the intent's words by their role (03 / Layout): each into a free text slot of the layout that holds that role; an instruction on a
  // voice-led layout is said, not written (the first step's line, when it has none); explanation pieces are the model itself
  const L0=(cat?.components?.layouts||result._layouts)?.[c.layout],extra=[];
  for(const[j,m]of(result._more||[]).entries()){const k=L0&&Object.keys(L0.slots).find(k=>k!==W.slot&&!extra.some(e=>e.slot===k)&&['slot:model','slot:diagram'].includes(L0.slots[k].slot));if(k)extra.push({id:'model-'+(j+2),slot:k,component:m.offer,role:'info:explanation',values:m.values})}
  const text=[],L=(cat?.components?.layouts||result._layouts)?.[c.layout],used=new Set([W.slot,...(W2?[W2.slot]:[]),...OPT.map(o=>o.slot),...extra.map(e=>e.slot)]),TEXT=['title','sub','header','givens','callout','knowns','body','caption','label','stem','footer','hint','nudge'],CLS={title:'cc-title',label:'cc-label',caption:'cc-caption'};
  if(L)n.items.forEach((x,i)=>{if(!x.text||(x.role==='info:explanation'&&x.as!=='definition'))return;   // explanation pieces are the model itself, but a definition is its words
   if(x.role==='info:instruction'&&L.voiceLed){const st=steps.find(s=>s.by==='by:learner')||steps[0];if(st&&!st.line)st.line=x.text;return}
   const k=Object.keys(L.slots).find(k=>L.slots[k].info===x.role&&!used.has(k)&&TEXT.includes(L.slots[k].slot.slice(5)));if(!k)return;used.add(k);
   // the component that carries the piece in that slot (routes.json fills, from 07 / Components: the first whose when holds); none, the words as text
   const fl=(result._fills||[]).find(f=>f.role===x.role&&(!f.slot||f.slot===L.slots[k].slot)&&(f.when===undefined||P().test(f.when,{need:n,piece:x,slot:L.slots[k].slot})===true));
   if(fl){extra.push({id:x.role.slice(5)+'-'+(i+1),slot:k,component:fl.offer,role:x.role,values:{text:x.text}});return}
   text.push({slot:k,text:x.text,id:x.role.slice(5)+'-'+(i+1),class:CLS[L.slots[k].slot.slice(5)]||'cc-body',role:x.role})});
  // the check moment judges (13 / Interaction): the learner's step ends right (the model correct, its words) or wrong (the tutor's reply)
  if(n.moment==='moment:check'){const st=steps.find(s=>s.by==='by:learner');if(st){st.afterRight={line:say('right',''),do:[{component:W.id,state:'correct'}]};st.afterWrong={after:'after-wrong:reply',line:say('wrong','')}}}
  // the scene is set first (13 / Interaction): a board with a context piece opens on it, read at rest, before the eye goes to the focus
  if(extra.some(e=>e.role==='info:context')||text.some(t=>t.role==='info:context'))steps.unshift({id:'scene',by:'by:app',stage:'stage:comprehend',line:say('scene','')});
  return{canvas:'2.5.0',key,band:n.band||'band:middle',kind:'board-kind:practice',...(n.moment?{moment:n.moment}:{}),layout:c.layout,form:n.form,claim,source:{need:n,...(c.board?{board:c.board}:{})},components:[W,...(W2?[W2]:[]),...OPT,...extra],text,steps}}
 // boards: board specs (reference/boards/); those that draw a visual model (source.visualModel) are what a need's visual routes to
 const wbs=boards=>{const o={};for(const b of boards||[])if(b.source?.widget)(o[b.source.widget]||=[]).push(b);return o};
 function catalogue({components,limits,routes,vocabulary,plan,boards,C}){const purpose={};if(plan)for(const g of plan.groups)for(const t of g.types)for(const v of t.variants)purpose['variant:'+t.type+'.'+v.name]={for:v.for,typeFor:t.for,notFor:t.notFor};const groupOf={};if(plan)for(const g of plan.groups)for(const t of g.types)for(const v of t.variants)groupOf['variant:'+t.type+'.'+v.name]=g.id;return{components,routes,purpose,groupOf,fit:limits.fit,boards:Object.fromEntries((boards||[]).filter(b=>b.source?.visualModel).map(b=>[b.source.visualModel,b])),widgets:Object.fromEntries(Object.entries(wbs(boards)).map(([w,l])=>[w,l.find(b=>'widget:'+b.key===w)||l[0]])),widgetBoards:wbs(boards),C:C||global.ContentCanvas,rules:Object.fromEntries(limits.rules.map(r=>[r.id,r])),terms:vocabulary?new Map(vocabulary.terms.map(t=>[t.id,t])):null}}
 // the move that realises a verb on a component: the vocabulary's realisedBy entry whose on names the component, else its first move
 // (moveFor("verb:focus", "variant:fraction.circle", cat) is move:rest; on a bar, move:focusFrame); null when the verb names no move
 function moveFor(verb,offer,cat){const t=cat.terms?.get(verb);if(!t)return null;const ms=(t.realisedBy||[]).map(x=>typeof x==='string'?{id:x}:x).filter(x=>x.id?.startsWith('move:'));return(ms.find(x=>x.on?.includes(offer))||ms[0])?.id||null}
 const api=Object.freeze({route,toBoard,catalogue,moveFor});
 global.ContentCanvasRouter=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
