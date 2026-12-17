/* Content Canvas 2.5.0 · board specs: the composition and sequence levels. A board spec (components/board.schema.json)
   is a layout, components in its slots with their values, and steps; this file validates one (no DOM: it runs in Node
   too), mounts one through canvas.js and measures the fit there and then, and plays its steps as an applet (waiting for
   the learner) or as a video (playing the expected act). It adds nothing to ContentCanvas and calls only its public
   API: createComponent, validate, space (the box a component draws in, for the fit estimate), mount, the moves, sfx. The catalogue it checks against is content-canvas.components.json
   with components/limits.json (and, when given, the vocabulary's ids); ContentCanvasBoard.catalogue(...) joins them.
   Every error is {path, code, message, fix}: what is wrong, where, and what to change, for a person or a model. */
(function(global){'use strict';
 const P=()=>global.ContentCanvasPredicates||(typeof require==='function'?require('./predicates.js'):null);
 const strip=(id,prefix)=>typeof id==='string'&&id.startsWith(prefix+':')?id.slice(prefix.length+1):id;
 const words=s=>String(s||'').replace(/\{[^}]*\}/g,'x').split(/\s+/).filter(Boolean).length;
 // the moves a step may name, with how each is called on the parts it names; other moves take arguments a spec cannot name yet
 const MOVES={
  judge:(C,els,a)=>C.judge(els[0],a.state||'correct',{siblings:els.slice(1),...(a.at?{at:a.at}:{}),...(a.hold!=null?{hold:a.hold}:{})}),unjudge:(C,els)=>els.forEach(e=>C.unjudge(e)),
  tapHint:(C,els,a)=>C.tapHint(els[0],a),rest:(C,els,a,others)=>C.rest(els,others),unrest:(C,els)=>C.unrest(els),
  bringIn:(C,els,a)=>Promise.all(els.map(e=>C.bringIn(e,a))),leave:(C,els)=>C.leave(els),fadeIn:(C,els,a)=>C.fadeIn(els,a),
  appear:(C,els,a)=>C.appear(els,a),countBadge:(C,els,a)=>C.countBadge(els,a),sheen:(C,els)=>C.sheen(els[0]),focusFrame:(C,els,a)=>C.focusFrame(els,a),
  // general moves on parts, their places named by the spec (3 Dec 2026): to {part, index[, component]} or dx/dy, turn, flip, copy, stagger
  glide:(C,els,a,o,find)=>C.place(els,placeArgs(a,find,'glide')),arc:(C,els,a,o,find)=>C.place(els,placeArgs(a,find,'arc')),
  hop:(C,els,a,o,find)=>C.place(els,placeArgs(a,find,'hop')),snap:(C,els,a,o,find)=>C.place(els,placeArgs(a,find,'snap')),
  lift:(C,els)=>Promise.all(els.map(e=>C.lift(e))),settle:(C,els)=>Promise.all(els.map(e=>C.settle(e))),
  part:(C,els,a)=>C.part(els,{gap:a.gap??12,axis:a.axis||'y',bump:!!a.bump}),unpart:(C,els,a)=>C.unpart(els,{axis:a.axis||'y'}),
  shadePart:(C,els,a)=>C.shadePart(els,{on:a.on!==false,rise:!!a.rise,grow:!!a.grow,...(a.from?{from:a.from}:{})}),tint:(C,els,a)=>C.tint(els,a.hue||null),
  draw:(C,els)=>Promise.all(els.map(e=>C.draw(e))),copyDown:(C,els,a)=>Promise.all(els.map(e=>C.copyDown(e,a.pitch!=null?{pitch:a.pitch}:{}))),
  converge:(C,els,a,o,find)=>C.converge(els,{to:find(a.to)}),
  // the K2 moves (4 Dec 2026, Books): glyphArrive (the parts named arrive; the other parts of that name are the neighbours that make room, unless aside is false),
  // copyMove (a copy travels to a place; the copies are parts named copy) and moveAway (a part, a copy, leaves), toolCut (fraction · slice's cut along the part named, a line or path)
  glyphArrive:(C,els,a,others)=>Promise.all(els.map(e=>C.glyphArrive(e,{aside:a.aside===false?[]:others,axis:a.axis||'x',...(a.room!=null?{room:a.room}:{})}))),
  copyMove:(C,els,a,o,find)=>C.copyMove(els,{to:a.to?find(a.to):null,dx:a.dx||0,dy:a.dy||0,turn:a.turn||0,stagger:a.stagger||0,path:a.path||'arc'}),
  // the K1 marks (4 Dec 2026, Books): braceParts, outlineParts, guideLine (to: a part); unmark takes them away. Kept through a redraw, as notes are
  braceParts:(C,els,a)=>C.braceParts(els,{side:a.side||'under',shape:a.shape||'curly',text:a.text??'',textRole:a.textRole||'label',role:a.role||'concept',...(a.hue?{hue:a.hue}:{}),...(a.sound===false?{sound:false}:{})}),
  // the answer joins the place that asked (11 Dec 2026, Mahesh's notes 3 and 8): the value travels from the parts named (a picked option, the working)
  // into the ? of the place named by to: fillUnknown into the working's ? (the options then leave), fillLabel into the label on the model that asked
  fillUnknown:(C,els,a,o,find,place)=>C.fillUnknown(els,{to:place(a.to),...(a.text!=null?{text:String(a.text)}:{})}),
  fillLabel:(C,els,a,o,find,place)=>C.fillLabel(els,{to:place(a.to),...(a.text!=null?{text:String(a.text)}:{})}),
  outlineParts:(C,els,a)=>C.outlineParts(els,{kind:a.kind||'ring',...(a.role?{role:a.role}:{}),...(a.sound===false?{sound:false}:{})}),
  guideLine:(C,els,a,o,find)=>C.guideLine(els,{to:find(a.to),from:a.from||'centre',at:a.at||'centre',dashed:a.dashed!==false,role:a.role||'concept',...(a.sound===false?{sound:false}:{})}),
  unmark:(C,els,a)=>C.unmark(els[0],a.kind?{kind:a.kind}:{}),
  // marks on a zone of a picture (Books K4): markZone {mark, from} on each part named; unmarkZone {mark} takes them away
  markZone:(C,els,a)=>Promise.all(els.map(e=>C.markZone(e,{mark:a.mark||'pick',...(a.from?{from:a.from}:{})}))),unmarkZone:(C,els,a)=>Promise.all(els.map(e=>C.unmarkZone(e,a.mark?{mark:a.mark}:{}))),
  moveAway:(C,els,a)=>C.moveAway(els,{dx:a.dx||0,...(a.dy!=null?{dy:a.dy}:{})}),toolCut:(C,els,a)=>Promise.all(els.map(e=>C.toolCut(e,{tool:a.tool||'knife',material:a.material||'plain'}))),
  // text and marks at places Canvas works out on the parts (3 Dec 2026): note {text, role, place}, endLine {axis}; unnote takes them away. Kept through a redraw
  note:(C,els,a)=>C.note(els,{text:a.text??'',role:a.role||'label',place:a.place||'beside',...(a.hue?{hue:a.hue}:{})}),endLine:(C,els,a)=>C.endLine(els,{axis:a.axis||'auto'}),
  unnote:(C,els)=>{const svg=els[0]?.ownerSVGElement||els[0];svg?.querySelectorAll?.('[data-cc-part=note],[data-cc-part=end-line],[data-cc-part=mark-brace],[data-cc-part=mark-outline],[data-cc-part=guide-line]').forEach(e=>e.remove())},
  // the first-time cue on the parts named (or the targets a component holds, part left out): Learn's scrim and hole, or on a practice board
  // (data-context practice) the kit's form, read from the board's tokens (D2); it plays on while the board goes on, and stops at the first touch
  firstCue:(C,els)=>{C.firstCue(els.length>1?els:els[0])},
  // the motion an answer control plays (Books K3): reveal, right, wrong, slideIn or pop (the loops, listen and loading, need a stop a spec cannot name)
  controlMotion:(C,els,a)=>Promise.all(els.map(e=>C.controlMotion(e,a.kind||'reveal'))),
  // a target's state on each part named: default, selected, correct, wrong, revealed (a figure target: a practice board only, D5), muted, disabled
  targetState:(C,els,a)=>C.targetState(els,a.state||'default')};
 // the kind of target a learner's tap lands on (data-cc-target, kind:target): a target layer's own variant, an answer option, or a part of a drawing
 // by its name (a dot or a vertex is a point, a side or an edge a line, a thing of a set a thing), else a zone
 const PART_KIND={dot:'point',vertex:'point',point:'point','handle-dot':'point',line:'line',side:'line',edge:'line',arm:'line',segment:'line',thing:'thing',counter:'thing',item:'thing',bead:'thing'};
 const targetKind=(def,part)=>def?.type==='target'?def.variant:def?.type==='control'&&def.variant==='option'?'option':PART_KIND[[].concat(part)[0]]||'zone';
 const placeArgs=(a,find,path)=>({to:a.to?find(a.to):null,dx:a.dx||0,dy:a.dy||0,turn:a.turn||0,flip:!!a.flip,copy:!!a.copy,stagger:a.stagger||0,steps:a.steps||1,lift:a.lift??1,path});
 // the args a step may give each move: a type each ('num', 'int', 'bool', 'ref' = {part, index, component?}, or a list of values); moves not listed
 // here keep their own options. A move outside these and MOVES is refused. Moves that bring a part in show it if it waits hidden (hiddenParts).
 const HUES=['teal','pink','orange','gold','grape','azure','violet','blue','cocoa','apple']; // every hue canvas.css draws (tint takes each)
 // referents (11 Dec 2026, Mahesh's note 12): a board may map what its symbols stand for to hues ({friend1: 'grape'}); a hue named by a referent key
 // is that referent's hue, so a friend's fraction, label, strip and card take one hue. Anything else is passed on as given
 const hueOf=(v,spec)=>typeof v==='string'&&!HUES.includes(v)&&spec?.referents&&Object.hasOwn(spec.referents,v)?spec.referents[v]:v;
 const refValues=(v,spec)=>{if(!spec?.referents||!v)return v;const o={...v};if(o.hue!==undefined)o.hue=hueOf(o.hue,spec);if(Array.isArray(o.hues))o.hues=o.hues.map(h=>hueOf(h,spec));return o};
 // header and footer (11 Dec 2026, Mahesh's note 11): a board that names either takes them as text slots, header the story's claim across the top,
 // footer the instruction under the model; the layout's own slots are laid in the room between them, kept in proportion
 const ZONE={top:24,bottom:499.75,header:44,footer:36,gap:12};
 // (11 Dec 2026, seat test G1) a slot whose height the layout sets (fixed: an option row, a callout, one line of working) keeps it: in each column
 // the room the zones take comes from the slots that share what is left, the gaps kept; a column with no such slot, or too little room, is kept in proportion
 function zoned(L,spec){if(!L||spec?.header===undefined&&spec?.footer===undefined)return L;const bx=Object.values(L.slots).map(s=>s.box),x0=Math.min(...bx.map(b=>b[0])),x1=Math.max(...bx.map(b=>b[0]+b[2])),r=n=>Math.round(n*100)/100;
  const c0=spec.header!==undefined?ZONE.top+ZONE.header+ZONE.gap:ZONE.top,c1=spec.footer!==undefined?ZONE.bottom-ZONE.footer-ZONE.gap:ZONE.bottom,k=(c1-c0)/(ZONE.bottom-ZONE.top),slots={};
  const cols=[];for(const[n,s]of Object.entries(L.slots)){const[x,,w]=s.box;let c=cols.find(c=>x<c.x1-.5&&x+w>c.x0+.5);if(!c)cols.push(c={x0:x,x1:x+w,ss:[]});c.x0=Math.min(c.x0,x);c.x1=Math.max(c.x1,x+w);c.ss.push([n,s])}
  for(const c of cols){const ys=[...new Set(c.ss.map(([,s])=>s.box[1]))].sort((a,b)=>a-b),rows=ys.map(y=>{const ss=c.ss.filter(([,s])=>s.box[1]===y);return{y,ss,h:Math.max(...ss.map(([,s])=>s.box[3])),fixed:ss.every(([,s])=>s.fixed)}});
   const flex=rows.filter(w=>!w.fixed).reduce((a,w)=>a+w.h,0),last=rows[rows.length-1],held=(last.y+last.h-rows[0].y)-flex,room=(c1-c0)-(rows[0].y-ZONE.top)-(ZONE.bottom-last.y-last.h)-held;
   if(!flex||room<=0){for(const[n,s]of c.ss){const[x,y,w,h]=s.box;slots[n]={...s,box:[x,r(c0+(y-ZONE.top)*k),w,r(h*k)]}}continue}
   const kf=room/flex;let at=c0+(rows[0].y-ZONE.top);rows.forEach((w,i)=>{const sc=w.fixed?1:kf;for(const[n,s]of w.ss){const[x,,wd,h]=s.box;slots[n]={...s,box:[x,r(at),wd,r(s.fixed?h:h*sc)]}}at+=w.h*sc+(i<rows.length-1?rows[i+1].y-w.y-w.h:0)})}
  if(spec.header!==undefined)slots.header={slot:'slot:header',box:[x0,ZONE.top,r(x1-x0),ZONE.header],text:'the story\'s claim'};
  if(spec.footer!==undefined)slots.footer={slot:'slot:footer',box:[x0,r(ZONE.bottom-ZONE.footer),r(x1-x0),ZONE.footer],text:'the instruction under the model'};
  return{...L,slots}}
 // parts a move draws on any component, so a later step may name them there: copy (place {copy}, copyMove), note and end-line (note, endLine), focus-frame, tool, mark-brace, mark-outline and guide-line (braceParts, outlineParts, guideLine), zone-mark (markZone)
 const MADE=new Set(['copy','note','end-line','focus-frame','tool','mark-brace','mark-outline','guide-line','zone-mark','target-mark']);
 const PLACE={to:'ref',dx:'num',dy:'num',turn:'num',flip:'bool',copy:'bool',stagger:'num'};
 const GUIDE_AT=['centre','over','under','before','beside','over-before','over-beside','under-before','under-beside'];
 const MOVE_ARGS={glide:PLACE,arc:{...PLACE,lift:'num'},hop:{to:'ref',dx:'num',dy:'num',copy:'bool',steps:'int',stagger:'num'},snap:{to:'ref',dx:'num',dy:'num',copy:'bool'},
  lift:{},settle:{},part:{gap:'num',axis:['x','y'],bump:'bool'},unpart:{axis:['x','y']},shadePart:{on:'bool',rise:'bool',grow:'bool',from:['base','top','start','end','centre','auto']},tint:{hue:[...HUES,null]},
  draw:{},copyDown:{pitch:'num'},converge:{to:'ref'},note:{text:'str',role:['label','name','fraction','verdict'],place:['beside','before','over','under','inside','end','out'],hue:'hue'},fillUnknown:{to:'fill-to',text:'str'},fillLabel:{to:'fill-to',text:'str'},endLine:{axis:['auto','x','y','radial']},unnote:{},judge:{state:['correct','wrong'],at:['beside','inside'],hold:'num'},
  glyphArrive:{aside:'bool',axis:['x','y'],room:'num'},copyMove:{to:'ref',dx:'num',dy:'num',turn:'num',stagger:'num',path:['glide','arc','hop','snap']},moveAway:{dx:'num',dy:'num'},toolCut:{tool:['knife','wheel','scissors','auto'],material:'str'},
  braceParts:{side:['over','under','beside','before'],shape:['curly','square'],text:'str',textRole:['label','name','fraction','verdict'],role:['concept','action','attention'],hue:'hue'},outlineParts:{kind:['ring','trace','reference'],role:['concept','action','attention']},
  guideLine:{to:'ref',from:GUIDE_AT,at:GUIDE_AT,dashed:'bool',role:['concept','action','attention']},unmark:{kind:['brace','outline','guide']},
  markZone:{mark:['pick','correct','wrong','target','point'],from:['base','top','start','end','centre']},unmarkZone:{mark:['pick','correct','wrong','target','point']},
  firstCue:{},controlMotion:{kind:['reveal','right','wrong','slideIn','pop']},targetState:{state:['default','selected','correct','wrong','revealed','muted','disabled']}};
 const MARKS=new Set(['note','endLine','braceParts','outlineParts','guideLine']);
 // a claim card and the working that resolves it share a stem side by side (13 Dec 2026, seat test 3, W4): stacked, they overrun P05's stem, so a seat took the claim off
 const claimRow=(spec,slot)=>{const ws=spec.components.filter(x=>x.slot===slot);return ws.length>1&&ws.some(x=>x.component==='variant:content.claim')&&ws.every(x=>x.component.startsWith('variant:content.'))};
 const PAD_ON_HIT=44;   // a number pad's box on the working's ?: at least a learner's target across (the band's --cc-hit, this when it is not set)
 const QUIET_EMPTY=new Set(['unnote','unmark','unmarkZone','unjudge','leave','unrest']);   // moves that take away what may already be gone
 const KEEPS_HIDDEN=new Set(['fillUnknown','fillLabel','judge','unjudge','rest','unrest','tapHint','sheen','focusFrame','leave','tint','shadePart','note','endLine','unnote','moveAway','braceParts','outlineParts','guideLine','unmark','markZone','unmarkZone','firstCue','targetState']);
 function catalogue({components,limits,vocabulary,C}){const ids=vocabulary?new Set(vocabulary.terms.map(t=>t.id)):null,real={};
  if(vocabulary)for(const t of vocabulary.terms)if(t.realisedBy)real[t.id]=t.realisedBy;
  // afterWrong.after's names: each after-wrong: term, by its id, its aka where the vocabulary carries them (the bare stays, reply), and
  // after:* (the books names, one release); a vocabulary of ids alone still names the three by id
  const after={};for(const t of vocabulary?.terms||AFTER_TERMS)if(t.id.startsWith('after-wrong:'))for(const n of[t.id,...(t.aka||[]),'after:'+t.id.slice(12)])after[n]=t.id.slice(12);
  return{components,limits,ids,real,after,C:C||global.ContentCanvas,rules:Object.fromEntries(limits.rules.map(r=>[r.id,r]))}}
 // afterWrong.after (kind:after-wrong): what a wrong answer plays besides afterWrong's line. reply: the line alone, nothing moves.
 // moves: the line, then afterWrong.do (the model's wrong ending; [] plays nothing). stays: the picture stays as it stands and afterRight's
 // moves play again, less those that would tell the answer (a move marked tells: true, a judge or zone verdict) and less any words written
 // on the board (text, a note, an end line, a mark's text); the line is said. Left out: moves where afterWrong gives do, else reply
 // (stays is the books' default for an act step; on a board left without after it would replay afterRight moves not marked tells)
 const AFTER_TERMS=['stays','reply','moves'].map(n=>({id:'after-wrong:'+n,parent:'kind:after-wrong',aka:n==='moves'?[]:[n]}));
 const afterName=(v,cat)=>typeof v==='string'&&Object.hasOwn(cat.after,v)?cat.after[v]:null,afterOf=(aw,cat)=>aw?.after===undefined?(aw?.do?'moves':'reply'):afterName(aw.after,cat);
 const TELLS=new Set(['judge','markZone','note','endLine']),tells=a=>a.tells===true||a.text!==undefined||a.args?.text!==undefined||!!a.move&&TELLS.has(strip(a.move,'move'));
 // what a wrong answer on step plays besides its line (the acts, unfilled): the board player's own choice, read by check-boards
 function wrongActs(step,cat){const aw=step.afterWrong||{},k=afterOf(aw,cat);return k==='moves'?aw.do||[]:k==='stays'?(step.afterRight?.do||[]).filter(a=>!tells(a)):[]}
 function nearest(name,list){const n=String(name).toLowerCase();let best=null,score=-1;for(const x of list){let s=0;const y=x.toLowerCase();for(let i=0;i<Math.min(n.length,y.length)&&n[i]===y[i];i++)s++;if(y.includes(n)||n.includes(y))s+=4;if(s>score){score=s;best=x}}return best}

 // a part a step names must be one the component draws (its parts, from parts.json, found by rendering) or one a move makes (MADE)
 const partNames=p=>typeof p==='string'&&p?[p]:Array.isArray(p)&&p.length&&p.every(x=>typeof x==='string'&&x)?p:null;
 function checkPart(p,def,at,err){if(p===undefined||!def)return;const ns=partNames(p);if(!ns){err(at,'part','part is a part name or a list of them','Write e.g. "cell" or ["cell", "whole"].');return}
  if(!def.parts)return;for(const n of ns)if(!MADE.has(n)&&!def.parts[n]){const real=Object.keys(def.parts);err(at,'part',def.type+' · '+def.variant+' draws no part '+n,real.length?'Name one of its parts: '+real.join(', ')+'.':'It draws no parts: act on the whole component (leave part out).')}}
 // the data fields a where may match on: those every named part carries
 const fieldsOf=(p,def)=>{const ns=partNames(p);if(!ns||!def?.parts||ns.some(n=>!def.parts[n]))return null;return ns.map(n=>def.parts[n]).reduce((a,b)=>a.filter(x=>b.includes(x)))};
 const whereValue=v=>typeof v==='number'&&isFinite(v)||typeof v==='string'||Array.isArray(v)&&v.length&&v.every(x=>typeof x==='number'||typeof x==='string');
 // a learner step's rung 2: the tutor's move after two wrong tries (demonstrate, else play, else on a gesture step respond on every index).
 // A step that can be answered wrong and has none of them would wait forever
 function checkLadder(ex,at,err){const g=ex.gesture!==undefined,canWrong=ex.right!==undefined||g&&ex.index!==undefined,rung2=ex.demonstrate!==undefined||ex.play!==undefined||g&&ex.index!==undefined;
  if(ex.demonstrate!==undefined){const d=ex.demonstrate;if(!d||typeof d!=='object'||Array.isArray(d)||d.line===undefined&&d.do===undefined||d.line!==undefined&&typeof d.line!=='string'||d.do!==undefined&&!Array.isArray(d.do)||Object.keys(d).some(k=>k!=='line'&&k!=='do'))err(at+'.demonstrate','demonstrate','demonstrate is the tutor\'s move at rung 2: {line, do}','Write e.g. {"line": "Watch: these two.", "do": [ ... ]}.')}
  if(canWrong&&!rung2)err(at,'ladder','A wrong answer here can come again and again: the step has no tutor\'s move for rung 2',g?'Give index (the right part or parts: the tutor taps them), or demonstrate: {line, do}.':'Give play (the right act, played by the tutor), or demonstrate: {line, do}.')}

 // ---- validate: no DOM
 function validate(spec,cat){
  const M=new Map(),m=w=>{if(!M.has(w))M.set(w,{});return M.get(w)};
  const E=[],err=(path,code,message,fix)=>E.push({path,code,message,fix}),C=cat.C,W=cat.components;
  const known=(id,path,prefix)=>{if(typeof id!=='string'||!id.startsWith(prefix+':')){err(path,'id',path+' must be a '+prefix+': id, not '+JSON.stringify(id),'Write it as '+prefix+':<name>.');return false}if(cat.ids&&!cat.ids.has(id)){err(path,'unknown-id',id+' is not in the vocabulary','Use one of the '+prefix+': ids in content-canvas.vocabulary.json.');return false}return true};
  if(!spec||typeof spec!=='object')return[{path:'$',code:'spec',message:'A board spec is an object',fix:'Send {canvas, key, band, layout, components, steps}.'}];
  for(const k of['canvas','key','band','layout','components'])if(spec[k]===undefined)err('$.'+k,'required','The spec has no '+k,'Add '+k+' (board.schema.json).');
  if(spec.canvas&&spec.canvas!==W.version)err('$.canvas','version','The spec is written for Canvas '+spec.canvas+'; this is '+W.version,'Write it for '+W.version+' and validate again.');
  const band=spec.band,hit=cat.limits.fit.hit[band];if(band&&known(band,'$.band','band')&&!hit)err('$.band','band','No hit target for '+band,'Use band:early, band:middle, band:upper or band:senior.');
  if(spec.kind)known(spec.kind,'$.kind','board-kind');if(spec.form)known(spec.form,'$.form','form');
  // context:practice: the board is the Practice product's (data-context="practice"), and takes the (practice) values and behaviours; left out, Learn
  for(const k of['header','footer'])if(spec[k]!==undefined&&(typeof spec[k]!=='string'||words(spec[k])>12))err('$.'+k,k,k+' is a short line of words (12 at most): '+(k==='header'?'the story\'s claim (Friend 1 takes 2/6)':'the instruction under the model (Shade 2/6)'),'Write it as one short text.');
  if(spec.referents!==undefined){if(!spec.referents||typeof spec.referents!=='object'||Array.isArray(spec.referents))err('$.referents','referents','referents maps what a symbol stands for to its hue: {friend1: "grape"}','Write an object of keys and hues.');
   else for(const[k,h]of Object.entries(spec.referents))if(!/^[a-z][a-z0-9-]*$/.test(k)||!HUES.includes(h))err('$.referents.'+k,'referents',k+' takes a hue of '+HUES.join(', '),'Give each referent one hue; a key is lower case.')}
  if(spec.context!==undefined&&known(spec.context,'$.context','context')&&spec.context!=='context:practice')err('$.context','context',spec.context+' is not a board context','Write context: context:practice, or leave it out for Learn.');
  const L=zoned(W.layouts[spec.layout],spec);if(spec.layout&&known(spec.layout,'$.layout','layout')&&!L)err('$.layout','layout',spec.layout+' is not in the layout catalogue','Choose a layout id from content-canvas.components.json layouts.');
  const slots=L?L.slots:{},taken={},byId={};
  (spec.components||[]).forEach((w,i)=>{const at='$.components['+i+']';
   if(byId[w.id])err(at+'.id','duplicate','Two components are named '+w.id,'Give each component its own id.');byId[w.id]=w;
   if(L&&!slots[w.slot])err(at+'.slot','slot',spec.layout+' has no slot '+w.slot,'Use one of: '+Object.keys(slots).join(', ')+'.');
   // a slot holds one component, or a column of answer controls and written results (control and content components only), or one
   // drawing with a second laid over it (layer: over): the overlay draws in the first one's frame, placed by at [x, y, scale], and the frame
   // grows to hold both (MO-14: a compass constructing on a number line)
   if(w.layer!==undefined&&w.layer!=='over')err(at+'.layer','layer','layer is over or absent','Write layer: over for a drawing laid over the one in its slot.');
   if(w.at!==undefined&&(w.layer!=='over'||!Array.isArray(w.at)||w.at.length!==3||!w.at.every(Number.isFinite)||!(w.at[2]>0)))err(at+'.at','at','at is [x, y, scale], on a component laid over another','Give at as [x, y, scale]: where the overlay\'s frame origin lands in the drawing under it, and its scale.');
   if(w.layer==='over'){const under=(spec.components||[]).filter(x=>x!==w&&x.slot===w.slot);if(under.length!==1||under[0].layer)err(at+'.layer','layer-under','An overlay lies over exactly one drawing in its slot; '+w.slot+' holds '+(under.map(x=>x.id).join(', ')||'nothing'),'Put one drawing in '+w.slot+' and lay this one over it.')}
   // a typed answer in place (C3, 14 Dec 2026): the number pad, fraction pad or input takes the ? of a component on the board, in that
   // component's slot, its box where the ? stands; beside the model (P03) only when the model draws no ?
   if(w.inPlace!==undefined){const t=w.inPlace,tw=(spec.components||[]).find(x=>x.id===t?.component);
    if(!t||typeof t!=='object'||!tw||tw===w||(t.index!==undefined&&!(Number.isInteger(t.index)&&t.index>=0)))err(at+'.inPlace','in-place','inPlace names another component on the board and which of its ? (index, from 0): {component, index?}','Give inPlace: {component: the id of the model whose ? the answer takes}.');
    else{if(!TYPED.test(String(w.component)))err(at+'.inPlace','in-place','Only a typed answer (a number pad, a fraction pad, an input) takes a ? in place; '+w.component+' is not one','Place a number pad, fraction pad or input, or drop inPlace.');
     if(w.slot!==tw.slot)err(at+'.slot','in-place','An answer in place shares the slot of '+tw.id+' ('+tw.slot+'), not '+w.slot,'Give it slot: '+tw.slot+'.');
     if(unknowns(tw,spec)<=(t.index||0))err(at+'.inPlace','in-place-unknown',tw.id+' draws '+(unknowns(tw,spec)?unknowns(tw,spec)+' ?, none at index '+t.index:'no ?')+' for the answer to take','Put a ? where the answer goes (an item "?", unknownIndex), or place the answer beside the model.')}}
   const isControl=x=>/^variant:(control|content)\./.test(String(x?.component));if(taken[w.slot]&&!w.layer&&!w.inPlace&&!byId[taken[w.slot]]?.layer&&!(spec.components||[]).some(x=>x.slot===w.slot&&x.layer==='over')&&!(isControl(w)&&isControl(byId[taken[w.slot]])))err(at+'.slot','slot-taken','Slot '+w.slot+' already holds '+taken[w.slot],'Put one component in a slot (answer controls and written results may share one, stacked), or take a layout with more slots (S02 has two models).');if(!w.inPlace)taken[w.slot]=taken[w.slot]||w.id;
   const def=W.components[w.component];
   if(!def){const t=strip(w.component,'variant').split('.')[0];err(at+'.component','component',w.component+' is not a component','Use a variant: id'+(t?', such as '+(Object.keys(W.components).filter(k=>k.startsWith('variant:'+t+'.')).slice(0,6).join(', ')||nearest(w.component,Object.keys(W.components))):'')+'.');return}
   if(w.hiddenParts!==undefined&&(!Array.isArray(w.hiddenParts)||w.hiddenParts.some(x=>!x||typeof x.part!=='string'||x.index!==undefined&&![].concat(x.index).every(i=>Number.isInteger(i)&&i>=0))))err(at+'.hiddenParts','hidden-parts','hiddenParts is a list of {part, index}: a part name and its place (or places) among the parts of that name','Write e.g. [{"part":"cell","index":[2,3]}].');
   (Array.isArray(w.hiddenParts)?w.hiddenParts:[]).forEach((x,j)=>x&&typeof x.part==='string'&&checkPart(x.part,def,at+'.hiddenParts['+j+'].part',err));
   // a tutored (Learn) board has no Check (11 Dec 2026, Mahesh's note 6): the act, or a typed answer's full boxes, is the answer
   if(spec.context!=='context:practice'&&w.values?.check===true&&w.component==='variant:control.numpad')err(at+'.values.check','check-on-tutored','A tutored board adds no Check: '+w.component+' is judged when its boxes are full','Leave check out (it is false on a Learn board), or make the board context:practice.');
   for(const k of Object.keys(w.values||{}))if(!def.params[k])err(at+'.values.'+k,'value',def.type+' · '+def.variant+' takes no value '+k,'It takes: '+Object.keys(def.params).join(', ')+'.');
   let drawn=null;try{drawn=C.validate({type:def.type,variant:def.variant,values:fitValues(w,def,spec,slots,C),...(w.state?{state:strip(w.state,'state')}:{})})}catch(e){const rule=def.limits.map(r=>cat.rules[r]).find(r=>r.refusal&&e.message.includes(r.refusal));err(at+'.values','refused','canvas.js refuses '+def.type+' · '+def.variant+': '+e.message+(rule?' ('+rule.id+')':''),rule?rule.says:'Bring the values inside '+def.type+' · '+def.variant+"'s params schema and limits.")}
   m(w).drawn=drawn;m(w).def=def;
   if(drawn)for(const id of def.limits){const r=cat.rules[id];if(r.assert&&P().test(r.assert,drawn.values)===false)err(at+'.values','limit',r.id+': '+r.says,'Change the values so that '+P().say(r.assert)+'.')}
   // the fit is estimated on the box the component draws in with its own values (a counting · groups given a width is width + 10 wide), else its variant's space
   const sp=(drawn&&C.space?(()=>{try{return C.space(drawn)}catch(e){return null}})():null)||def.space;
   if(L&&slots[w.slot]&&sp.width){const[, ,sw,sh]=slots[w.slot].box,scale=Math.min(sw/sp.width,sh/sp.height);m(w).scale=scale;
    if(scale*12<cat.limits.fit.minText)err(at+'.slot','fit-estimate',def.type+' · '+def.variant+' in slot '+w.slot+' draws at '+scale.toFixed(2)+' of its size: its 12-unit labels would be '+(12*scale).toFixed(1)+' on the board, under the '+cat.limits.fit.minText+' minimum','Take a layout whose slot is at least '+Math.ceil(sp.width*cat.limits.fit.minText/12)+' x '+Math.ceil(sp.height*cat.limits.fit.minText/12)+' (S01 holds one model at 760 x 420).')}
  });
  // information roles and the focus (12 Dec 2026; 03 / Layout, 07 / Components, 06 / States, 13 / Interaction): each component and
  // text may name what it does for the learning intent (info:context, info:explanation, info:instruction); a board that names them
  // has one focus, its explanation, the part the learner looks at first. moment names where the board stands (moment:*).
  if(spec.moment!==undefined)known(spec.moment,'$.moment','moment');
  const roled=[...(spec.components||[]).map((w,i)=>['$.components['+i+']',w]),...(spec.text||[]).map((t,i)=>['$.text['+i+']',t])];
  for(const[at,x]of roled)if(x.role!==undefined)known(x.role,at+'.role','info');
  (spec.components||[]).forEach((w,i)=>{if(w.focus!==undefined&&w.focus!==true&&w.focus!==false)err('$.components['+i+'].focus','focus','focus is true, or left out','Write focus: true on the one component the learner looks at first.')});
  // C3 (14 Dec 2026): a typed answer goes in place when a component on the board draws the ? it answers
   // a tutored pad (no Check, not practice) already answers on the ? of the working in its slot (W5, 13 Dec 2026): it is in place
   const tutoredOn=w=>spec.context!=='context:practice'&&w.component==='variant:control.numpad'&&w.values?.check===false&&(spec.components||[]).some(x=>x.slot===w.slot&&x.component==='variant:content.expression'&&(x.values?.items||[]).some(t=>/\?/.test(String(t))));
   for(const[i,w]of(spec.components||[]).entries()){if(!TYPED.test(String(w.component))||w.inPlace||tutoredOn(w))continue;const m=(spec.components||[]).find(x=>x!==w&&!/^variant:control\./.test(String(x.component))&&unknowns(x,spec));
   if(m)err('$.components['+i+']','answer-in-place',w.id+' is typed beside '+m.id+', which draws the ? it answers: a typed answer goes in place','Type it in place: give '+w.id+' slot: '+m.slot+' and inPlace: {component: \''+m.id+'\'}.')}
  // the applet design guide (14 Dec 2026; applet-design-19, -23, applet-visual-05, applet-play-28): what a seat checks before a board is shown, where it is mechanical
  // claim: a board that names its roles or its moment says its one claim, the sentence everything on it serves
  if((roled.some(([,x])=>x.role!==undefined)||spec.moment!==undefined)&&!(typeof spec.claim==='string'&&spec.claim.trim()))err('$.claim','claim-missing','A board that names its roles or its moment says its claim: one sentence a teacher would say, which everything on the board serves','Write claim: the one sentence (a routed need carries it as need.claim).');
  // maths on the surface: what the board writes (values, text, header, footer; not the spoken lines) is notation, a point never bare, true signs
  {const bad=v=>{const t=String(v).trim();if(/^\d+\.$/.test(t))return t+' has a bare point: write '+t+'0';if(/(^|[\s(=+×−÷-])\.\d/.test(t))return t+' has a bare point: write 0'+t.slice(t.search(/\.\d/)).split(/\s/)[0];if(/\d\s*\*\s*\d/.test(t))return t+' writes * for times: write ×';if(/\d\s*[xX]\s*\d/.test(t))return t+' writes a letter x for times: write ×';if(/\d\s+-\s+\d/.test(t))return t+' writes a hyphen for minus: write −';return null};
   const walkT=(v,at)=>{if(typeof v==='string'){if(/^[a-z-]+:[a-z0-9.-]+$/.test(v))return;const b=bad(v);if(b)err(at,'maths-text',b,'Write the notation (applet-design-23): 12.0 not 12., 0.23 not .23, × and −, never * or x.')}else if(Array.isArray(v))v.forEach((x,k)=>walkT(x,at+'['+k+']'));else if(v&&typeof v==='object')for(const[k,x]of Object.entries(v))walkT(x,at+'.'+k)};
   (spec.components||[]).forEach((w,i)=>walkT(w.values,'$.components['+i+'].values'));(spec.text||[]).forEach((t,i)=>walkT(t.text,'$.text['+i+'].text'));for(const z of['header','footer'])if(spec[z]!==undefined)walkT(spec[z],'$.'+z);
   (spec.steps||[]).forEach((st,i)=>{for(const a of[...[].concat(st.do||[]),...[].concat(st.afterRight?.do||[])])for(const op of[].concat(a?.args?.ops||[]))if(Array.isArray(op))for(const x of op)if(typeof x==='string'&&/(^|\s)(?:[A-Za-z]\w*=)?[~^&#@]?[*xX](?=\s|$)/.test(x)&&/\d/.test(x))err('$.steps['+i+']','maths-text','The working writes * or x for times in '+x,'Write × (applet-design-23).')})}
  // gold is the one thing now (applet-visual-05): never a default fill or a category, one gold thing a step, never on a learner's or a judged box
  {const goldHue=h=>h==='gold'||(typeof h==='string'&&spec.referents?.[h]==='gold');
   for(const[k,h]of Object.entries(spec.referents||{}))if(h==='gold')err('$.referents.'+k,'gold-default','Gold is the one thing now, never a category: '+k+' is mapped to gold','Give the referent another hue (orange where it must be warm).');
   (spec.components||[]).forEach((w,i)=>{const v=w.values||{};if(goldHue(v.hue)||(Array.isArray(v.hues)&&v.hues.some(goldHue)))err('$.components['+i+'].values','gold-default',w.id+' is drawn gold from the start: gold is the one thing now, never a default fill','Draw it in its own hue and light it gold with a move when it is the thing now.')});
   const byIdG=Object.fromEntries((spec.components||[]).map(w=>[w.id,w])),isGold=a=>{if(!a||typeof a!=='object')return false;if(goldHue(a.args?.hue))return true;return[].concat(a.args?.ops||[]).some(op=>Array.isArray(op)&&op[0]==='tint'&&goldHue(op[op.length-1]))};
   const judgedIn=acts=>new Set(acts.filter(a=>a&&['correct','wrong'].includes(strip(String(a.state||a.args?.state||''),'state'))).map(a=>a.component));
   (spec.steps||[]).forEach((st,i)=>{for(const[part,acts]of[['do',[].concat(st.do||[])],['afterRight.do',[].concat(st.afterRight?.do||[])]]){const g=acts.filter(isGold),j=judgedIn(acts);
    if(g.length>1)err('$.steps['+i+'].'+part,'gold-one','Two gold things at once in '+st.id+': '+g.map(a=>a.component).join(', '),'Light one thing gold a step; pass the gold along (the box it leaves rests as the next one lights).');
    for(const a of g){const w=byIdG[a.component];if(w&&/^variant:control\./.test(String(w.component)))err('$.steps['+i+'].'+part,'gold-judged',a.component+' is where the learner acts: it is never lit gold','The attention ring marks where the learner acts; gold is for what the board shows.');else if(j.has(a.component))err('$.steps['+i+'].'+part,'gold-judged',a.component+' is judged in this step and lit gold','A judged box keeps its judgement; light the next thing instead.')}}})}
  // ask a settled board, one question at a time (applet-play-28): an ask follows something that settles the last one
  (spec.steps||[]).forEach((st,i)=>{const pv=spec.steps[i-1];if(i&&st.by==='by:learner'&&pv?.by==='by:learner'&&!pv.afterRight&&!pv.expect?.respondRight&&!(spec.components||[]).find(w=>w.id===pv.expect?.component)?.inPlace)err('$.steps['+i+']','ask-settled',st.id+' asks straight after '+pv.id+', with nothing between to settle the board','Let the answer land first: give '+pv.id+' an afterRight (its reply, and the move that draws its value), answer it in place, or put an app step between; then ask.')});
  {const foc=(spec.components||[]).filter(w=>w.focus===true);
   if(foc.length>1)err('$.components','focus-one','A board has one focus; '+foc.map(w=>w.id).join(', ')+' are all marked','Keep focus: true on the one component the learner looks at first, its explanation.');
   for(const w of foc)if(w.role!==undefined&&w.role!=='info:explanation')err('$.components['+(spec.components||[]).indexOf(w)+'].focus','focus-role','The focus is the explanation; '+w.id+' is '+w.role,'Put focus on the component whose role is info:explanation, or make this one the explanation.');
   if(!foc.length&&roled.some(([,x])=>x.role!==undefined))err('$.components','focus-none','A board that names its information roles names its focus too','Mark the info:explanation component focus: true.')}
  // hierarchy and motion (06 / States, 13 / Interaction), on a board that names its roles or its moment: one thing calls the eye at a
  // time; what sets the scene never calls it; the focus has the largest room of what is drawn; the moment decides who acts
  if(roled.some(([,x])=>x.role!==undefined)||spec.moment!==undefined){const byId2=Object.fromEntries((spec.components||[]).map(w=>[w.id,w])),LOUD=['emphasis','attention'];
   (spec.steps||[]).forEach((st,i)=>{const loud=new Set();for(const a of[].concat(st.do||[]))if(a&&LOUD.includes(strip(String(a.state||''),'state'))){loud.add(a.component);if(byId2[a.component]?.role==='info:context')err('$.steps['+i+'].do','context-quiet',a.component+' sets the scene; it is never set to '+strip(a.state,'state'),'Leave the context at rest: the eye goes to the explanation.')}
    if(loud.size>1)err('$.steps['+i+'].do','attention-one','Step '+st.id+' calls the eye to '+[...loud].join(' and ')+' at once','Set emphasis or attention on one component a step; move it on in the next.')});
   const foc=(spec.components||[]).find(w=>w.focus===true),area=w=>{const b=slots[w.slot]?.box;return b?b[2]*b[3]:0};
  if(foc&&L)for(const w of spec.components||[])if(w!==foc&&!w.layer&&!w.inPlace&&area(w)>area(foc)+1)err('$.components','focus-size',foc.id+', the focus, has less room ('+foc.slot+') than '+w.id+' ('+w.slot+')','Put the focus in the layout\'s largest slot, or choose a layout whose largest slot holds the explanation.');
   const learner=(spec.steps||[]).some(st=>st.by==='by:learner');
   if(/^moment:(introduce|model)$/.test(spec.moment||'')&&learner)err('$.steps','moment-asks',spec.moment+' asks nothing of the learner; a step here is by:learner','Make it moment:try (or moment:check), or let the app play every step.');
   if(spec.moment==='moment:check'&&learner&&!(spec.steps||[]).some(st=>st.by==='by:learner'&&(st.afterRight||st.afterWrong)))err('$.steps','moment-judges','moment:check judges the learner\'s answer; no learner step says what follows right or wrong','Give the learner step afterRight (the model correct, its words) and afterWrong.');
   if(/^moment:(try|check)$/.test(spec.moment||'')&&!learner)err('$.steps','moment-acts',spec.moment+' is the learner\'s; no step is by:learner','Add the step the learner plays, or make it moment:model.')}
  // a component does only what it can carry (07 / Components): its role is one of its info (the plan's, by group, type or variant)
  (spec.components||[]).forEach((w,i)=>{const d=W.components[w.component];if(w.role&&d?.info&&!d.info.includes(w.role))err('$.components['+i+'].role','role-component',w.component+' carries '+d.info.join(', ')+', not '+w.role,'Give it one of its roles, or choose a component that carries '+w.role+' (content-canvas.plan.json: each variant\'s info).')});
  // a piece sits in a slot that holds its role (03 / Layout): the slot's role is its slot term's (layouts' slots carry info)
  if(L)for(const[at,x]of roled){const si=slots[x.slot]?.info;if(x.role&&si&&x.role!==si&&!x.inPlace)err(at+'.role','role-slot',x.slot+' holds '+si+'; this is '+x.role,'Put it in a slot that holds '+x.role+' ('+(Object.keys(slots).filter(k=>slots[k].info===x.role).join(', ')||'this layout has none: choose another layout')+').')}
  // rules across components on one board
  for(const r of cat.limits.rules.filter(r=>r.kind==='compose'&&r.same)){const ws=(spec.components||[]).filter(w=>m(w).def&&r.on.includes('type:'+m(w).def.type)&&m(w).drawn);
   if(ws.length>1&&new Set(ws.map(w=>JSON.stringify(m(w).drawn.values[r.same]))).size>1)err('$.components','compose',r.id+': '+r.says,'Give '+ws.map(w=>w.id).join(' and ')+' the same '+r.same+'.')}
  // text and the band's reading ceiling
  let reread=0;(spec.text||[]).forEach((t,i)=>{const at='$.text['+i+']';if(L&&!slots[t.slot])err(at+'.slot','slot',spec.layout+' has no slot '+t.slot,'Use one of: '+Object.keys(slots).join(', ')+'.');else if(taken[t.slot])err(at+'.slot','slot-taken','Slot '+t.slot+' holds component '+taken[t.slot],'Put the words in a free slot.');reread+=words(t.text)});
  const bandTerm=W.bands?.[band];
  if(bandTerm&&reread>bandTerm.words)err('$.text','band-words','The board carries '+reread+' words; '+band+' allows '+bandTerm.words+' re-read words','Cut the words, or say them: a voice-led board names results, never the question.');
  if(/^layout:S0/.test(spec.layout||'')&&(spec.text||[]).some(t=>/\?\s*$/.test(t.text)))err('$.text','voice-led','A voice-led stage layout carries no question on the board','Put the question in the step line; on the board, name results only.');
  // steps
  const sid=new Set();(spec.steps||[]).forEach((s,i)=>{const at='$.steps['+i+']';
   if(sid.has(s.id))err(at+'.id','duplicate','Two steps are named '+s.id,'Give each step its own id.');sid.add(s.id);
   if(!['by:app','by:learner'].includes(s.by))err(at+'.by','by','A step is played by:app or by:learner','Set by.');
   if(s.stage)known(s.stage,at+'.stage','stage');if(s.verb)known(s.verb,at+'.verb','verb');
   const g=s.expect?.gesture!==undefined,tf=a=>g?tapFill(a,0,'correct'):a;
   const acts=[...(s.do||[]).map((a,j)=>[a,at+'.do['+j+']']),...((s.afterRight||{}).do||[]).map((a,j)=>[tf(a),at+'.afterRight.do['+j+']']),...((s.afterWrong||{}).do||[]).map((a,j)=>[tf(a),at+'.afterWrong.do['+j+']'])];
   if(s.expect?.play)acts.push([s.expect.play,at+'.expect.play']);
   if(g)for(const k of['respond','respondRight','respondWrong','undo'])(s.expect[k]||[]).forEach((a,j)=>acts.push([tf(a),at+'.expect.'+k+'['+j+']']));
   if(!g)for(const k of['respond','respondRight','respondWrong','undo'])if(s.expect?.[k]!==undefined)err(at+'.expect.'+k,'gesture',k+' plays on a tap: only a gesture step has it','Use afterRight and afterWrong, or make it a gesture step.');
   (s.expect?.demonstrate?.do||[]).forEach?.((a,j)=>acts.push([tf(a),at+'.expect.demonstrate.do['+j+']']));
   for(const[a,ap]of acts)checkAct(a,ap,spec,byId,slots,taken,cat,err,m);
   if(g)checkGesture(s.expect,at+'.expect',byId,err,m);
   if(s.by==='by:learner'&&s.expect)checkLadder(s.expect,at+'.expect',err);
   if(s.by==='by:learner'){if(!s.expect)err(at+'.expect','expect','A learner step says what it waits for','Add expect: {answer, component, interaction, right, play}.');else{
    known(s.expect.answer,at+'.expect.answer','answer');const rb=cat.real[s.expect.answer]||[];if(rb.length&&rb.every(x=>x.fit==='gap'))err(at+'.expect.answer','answer-unrealised',s.expect.answer+' has no Canvas part yet ('+rb.map(x=>x.id).join(', ')+')','Ask the learner another way, or raise the ask.');
    const w=byId[s.expect.component];if(s.expect.component&&!w)err(at+'.expect.component','component','No component '+s.expect.component+' on the board','Name a component id.');
    if(s.expect.answer==='answer:fraction'&&w&&w.component!=='variant:control.fraction-pad')err(at+'.expect.component','answer-part','answer:fraction is keyed on a fraction pad, not '+w.component,'Add a variant:control.fraction-pad component and name it in expect.component.');
    const wd=w&&m(w).def;if(wd&&s.expect.interaction&&!wd.interactions.some(x=>x.id===s.expect.interaction))err(at+'.expect.interaction','interaction',wd.type+' · '+wd.variant+' has no '+s.expect.interaction,'It has: '+wd.interactions.map(x=>x.id).join(', ')+'.');
    if(wd&&s.expect.interaction){const x=wd.interactions.find(x=>x.id===s.expect.interaction);if(x&&x.by==='by:app')err(at+'.expect.interaction','by',s.expect.interaction+' is played by the app, not the learner','Wait for a learner interaction, or make this an app step.');
     const fit=cat.rules['limit:'+wd.type+'.part-size'];if(fit&&m(w).scale&&m(w).drawn&&fit.on.includes('variant:'+wd.type+'.'+wd.variant)){const pw=P().value(fit.measure.partWidth,m(w).drawn.values)*m(w).scale;if(pw<hit)err(at+'.expect','fit-hit','The learner taps parts '+pw.toFixed(1)+' board units wide; '+band+' needs '+hit,'Use fewer parts, a wider slot, or let the app play it.')}}
    if(s.expect.right!==undefined)try{P().reads(s.expect.right)}catch(e){err(at+'.expect.right','predicate',e.message,'Write right as a predicate (predicates.js).')}}}
   if(s.afterWrong?.after!==undefined){const k=afterName(s.afterWrong.after,cat);
    if(!k)err(at+'.afterWrong.after','after-wrong',JSON.stringify(s.afterWrong.after)+' is not an after-wrong','Write after-wrong:stays, after-wrong:reply or after-wrong:moves.');
    else if(k!=='moves'&&s.afterWrong.do?.length)err(at+'.afterWrong.do','after-wrong','after-wrong:'+k+(k==='reply'?' moves nothing':' replays afterRight\'s moves')+', so afterWrong plays no do of its own','Set after: after-wrong:moves to play do, or drop do.')}
   // tells marks an afterRight move that states the answer: after-wrong:stays leaves it out
   [['do',s.do],['afterWrong.do',s.afterWrong?.do],['expect.play',s.expect?.play&&[s.expect.play]],['expect.demonstrate.do',s.expect?.demonstrate?.do],...['respond','respondRight','respondWrong','undo'].map(k=>['expect.'+k,s.expect?.[k]])].forEach(([k,l])=>Array.isArray(l)&&l.forEach((a,j)=>{if(a?.tells!==undefined)err(at+'.'+k+(k==='expect.play'?'':'['+j+']')+'.tells','tells','tells marks an afterRight move that states the answer; it means nothing here','Drop tells.')}));
   ((s.afterRight||{}).do||[]).forEach((a,j)=>{if(a?.tells!==undefined&&typeof a.tells!=='boolean')err(at+'.afterRight.do['+j+'].tells','tells','tells is true or false','Write tells: true.')});
  });
  return E;
 }
 // a component that takes fitHeight (counting · groups) and whose spec leaves it out is fitted to its slot by its things: fitHeight is the
 // slot's height in the component's own units, so its pitch comes down rather than the whole figure, text and all (alone in its slot only)
 function fitValues(w,def,spec,slots,C){const v=refValues(w.values||{},spec);if(!def?.params?.fitHeight||v.fitHeight!==undefined||!slots?.[w.slot]||spec.components.filter(x=>x.slot===w.slot).length>1)return v;
  let sp=null;try{sp=C.space({type:def.type,variant:def.variant,values:v})}catch(e){return v}if(!sp?.width)return v;const[, ,sw,sh]=slots[w.slot].box;
  return sp.height/sp.width>sh/sw?{...v,fitHeight:Math.floor(sh/sw*sp.width)}:v}
 // a gesture step: the learner taps a part of a component; the board says what the tap does (respond), what a second tap on it undoes
 // (undo, with picks:'toggle'), and whether the component's own response to the tap stays (effect:'none' turns it off)
 const GESTURES=['tap'],PICKS=['one','add','toggle'];
 function checkGesture(ex,at,byId,err,m){
  if(!GESTURES.includes(ex.gesture))err(at+'.gesture','gesture',(ex.gesture===undefined?'A gesture step names its gesture':ex.gesture+' is not a gesture a step can wait on yet'),'Use gesture: '+GESTURES.join(', ')+'.');
  if(!ex.component||!byId[ex.component])err(at+'.component','gesture','A gesture step names the component whose parts are tapped','Set component to a component id.');
  if(!partNames(ex.part))err(at+'.part','gesture','A gesture step names the part tapped (cell, piece, row, dot ...: a data-cc-part of the component), or a list of them','Set part.');else if(byId[ex.component])checkPart(ex.part,m(byId[ex.component]).def,at+'.part',err);
  for(const k of['respond','respondRight','respondWrong','undo'])if(ex[k]!==undefined&&!Array.isArray(ex[k]))err(at+'.'+k,'gesture',k+' is a list of acts','Write '+k+' as [ ... ].');
  if(ex.index!==undefined&&![].concat(ex.index).every(i=>Number.isInteger(i)&&i>=0))err(at+'.index','gesture','index is the right part\'s place (or places) among the parts named','Write a whole number or a list of them.');
  if(ex.effect!==undefined&&ex.effect!=='none'&&ex.effect!=='own')err(at+'.effect','gesture','effect is none (the component does nothing of its own on the tap) or own (its default response, the default)','Set effect: none, or leave it out.');
  if(ex.targets!==undefined&&(!Array.isArray(ex.targets)||!ex.targets.length||ex.targets.some(i=>!Number.isInteger(i)||i<0)))err(at+'.targets','gesture','targets are the places of the parts the learner may tap, among the parts of that name (from 0)','Give targets as places, [1, 2, 3], or leave it out for every part.');
  if(ex.picks!==undefined&&!PICKS.includes(ex.picks))err(at+'.picks','gesture','picks is one, add or toggle','Pick one.');
  if(ex.undo&&ex.picks!=='toggle')err(at+'.undo','gesture','undo plays when a tap takes a part back out of the picks; only picks:toggle does that','Set picks: toggle, or drop undo.');
  if(ex.interaction)err(at+'.interaction','gesture','A step waits on a gesture or on an interaction, not both','Drop one.');
  for(const k of['right','until'])if(ex[k]!==undefined)try{P().reads(ex[k])}catch(e){err(at+'.'+k,'predicate',e.message,'Write '+k+' as a predicate over {part, index, picked, count, values}.')}}
 // the groups the component makes now, for right and until (groups: [[thing index ...]]); none where it makes none
 function groupsNow(h){try{return h?global.ContentCanvas.groupsOf(h.getConfig()).groups:undefined}catch(e){return undefined}}
 // {index}, {verdict} and {picked} in a gesture step's acts: the tapped part's place, correct or wrong, and the places picked so far
 // {data.k}: the tapped part's own data field k (where: {r: "{data.r}"} is the tapped piece's row); left as written where no part was tapped (validate)
 function tapFill(a,i,verdict,picked=[i],data){if(a==='{index}')return i;if(a==='{verdict}')return verdict;if(a==='{picked}')return[...picked];if(data&&typeof a==='string'&&/^\{data\.[A-Za-z0-9_]+\}$/.test(a))return data[a.slice(6,-1)];if(Array.isArray(a))return a.map(x=>tapFill(x,i,verdict,picked,data));
  if(a&&typeof a==='object'){const o={};for(const[k,v]of Object.entries(a))o[k]=tapFill(v,i,verdict,picked,data);return o}return a}
 // a fill move's to: {text: id} (a text of the spec, or header, footer), {slot: name}, or {component, part?, index?}
 function fillTo(v,byId,spec,slots){if(!v||typeof v!=='object'||Array.isArray(v))return false;const ks=Object.keys(v);
  if(v.text!==undefined)return ks.length===1&&((spec.text||[]).some(t=>t.id===v.text)||['header','footer'].includes(v.text)&&spec[v.text]!==undefined);
  if(v.slot!==undefined)return ks.length===1&&!!slots[v.slot];
  return typeof v.component==='string'&&!!byId[v.component]&&ks.every(k=>['component','part','index'].includes(k))&&(v.part===undefined||typeof v.part==='string')&&(v.index===undefined||Number.isInteger(v.index)&&v.index>=0)}
 function checkAct(a,at,spec,byId,slots,taken,cat,err,m){
  if(a.sound&&!cat.C.sfx.names.includes(strip(a.sound,'sound')))err(at+'.sound','sound',a.sound+' is not in the sound library','Use a sound: id from the vocabulary.');
  if(a.text!==undefined){if(!slots[a.slot]||taken[a.slot])err(at+'.slot','slot','New words need a free text slot','Name a text slot of the layout.');return}
  const w=byId[a.component];if(!w){if(!a.sound)err(at+'.component','component','No component '+a.component+' on the board','Name a component id: '+Object.keys(byId).join(', ')+'.');return}
  const def=m(w).def;if(!def)return;
  // a claim card stays on the board to the end, judged on itself while the evidence builds (voice-spark-11; 13 Dec 2026, seat test 3, W4: it was
  // taken off to make room for the working): it is never hidden or sent away. On P05 it shares the stem with the working, side by side
  if(def.type==='content'&&def.variant==='claim'&&(a.hide||a.move&&['leave','moveAway'].includes(strip(a.move,'move'))))err(at,'claim-stays','A claim card stays on the board to the end, judged on itself while the evidence builds (voice-spark-11)','Leave it shown: judge it on the card (move:judge, part claim); on P05 the working stands beside it in the stem.');
  if(a.interaction){const x=def.interactions.find(x=>x.id===a.interaction);if(!x){err(at+'.interaction','interaction',def.type+' · '+def.variant+' has no '+a.interaction,'It has: '+(def.interactions.map(x=>x.id).join(', ')||'none')+'.');return}
   for(const[k,v]of Object.entries(a.args||{})){const s=x.args[k];if(!s){if(a.interaction==='interaction:working.step'||a.interaction==='interaction:working.play')continue;err(at+'.args.'+k,'arg',a.interaction+' takes no '+k,'It takes: '+(Object.keys(x.args).join(', ')||'nothing')+'.');continue}
    if(s.enum&&!s.enum.includes(v))err(at+'.args.'+k,'arg',k+' must be one of '+s.enum.join(', '),'Pick one.');if(s.minimum!==undefined&&(typeof v!=='number'||v<s.minimum||v>s.maximum))err(at+'.args.'+k,'arg',k+' must be '+s.minimum+' to '+s.maximum,'Bring it in range.')}
   if(a.interaction==='interaction:working.step'){const ops=cat.components.ops;for(const op of(a.args?.ops||[]))if(ops&&!ops.includes(op[0]))err(at+'.args.ops','op',op[0]+' is not a working op','Use an op of interaction-script.schema.json.')}}
  checkPart(a.part,def,at+'.part',err);for(const k of['to'])if(a.args?.[k]&&typeof a.args[k]==='object'&&typeof a.args[k].part==='string'){const w2=a.args[k].component?byId[a.args[k].component]:w;if(w2&&m(w2).def)checkPart(a.args[k].part,m(w2).def,at+'.args.'+k+'.part',err)}
  if(a.index&&typeof a.index==='object'&&!Array.isArray(a.index)&&a.index.where!==undefined){const wh=a.index.where;
   if(!wh||typeof wh!=='object'||Array.isArray(wh)||!Object.keys(wh).length||Object.keys(a.index).length>1||!Object.values(wh).every(whereValue))err(at+'.index','where-index','index {where} matches parts by their data fields: {field: value}, a value a number, a text, a list of them, or "{data.field}" (the tapped part\'s own, on a gesture step)','Write e.g. {"where": {"r": 2, "p": 1}}.');
   else{const f=fieldsOf(a.part,def);if(f)for(const k of Object.keys(wh))if(!f.includes(k))err(at+'.index.where.'+k,'where-index',[].concat(a.part).join(', ')+' on '+def.type+' · '+def.variant+' carries no data field '+k,f.length?'Match on its fields: '+f.join(', ')+'.':'Those parts carry no data: name them by place.')}}
  else if(a.index&&typeof a.index==='object'&&!Array.isArray(a.index)){const g=a.index.group;if(!(def.type==='counting'&&def.variant==='groups'))err(at+'.index','group-index','index {group} names a group of a collection (counting · groups), not of '+def.type+' · '+def.variant,'Name the parts by place, or by their data: {where: {...}}.');
   else if(![].concat(g).every(k=>Number.isInteger(k)&&k>=0)||g===undefined||(a.index.way!==undefined&&!['rows','cols','blocks','groups','joined','holders','dealt'].includes(a.index.way)))err(at+'.index','group-index','index {group, way?} is a group number (or several) and the way its groups are made','Write e.g. {"group": 0} or {"group": 1, "way": "dealt"}.')}
  if(a.move){const mv=strip(a.move,'move');if((mv==='fillUnknown'||mv==='fillLabel')&&!a.args?.to)err(at+'.args.to','move-arg',a.move+' needs to: the place that asked (where its ? stands)','Give to: {text: id}, {slot: name} or {component, part?, index?}.');if(!MOVES[mv])err(at+'.move','move',a.move+' takes arguments a board spec cannot name yet','Use one of move:'+Object.keys(MOVES).join(', move:')+', or the component\'s interaction.');
   else if(MOVE_ARGS[mv])for(const[k,v]of Object.entries(a.args||{})){const t=MOVE_ARGS[mv][k];if(!t){err(at+'.args.'+k,'move-arg',a.move+' takes no '+k,'It takes: '+(Object.keys(MOVE_ARGS[mv]).join(', ')||'nothing')+'.');continue}
    const ok=Array.isArray(t)?t.includes(v):t==='hue'?HUES.includes(v)||!!(spec.referents&&Object.hasOwn(spec.referents,v)):t==='fill-to'?fillTo(v,byId,spec,slots):t==='num'?typeof v==='number'&&isFinite(v):t==='int'?Number.isInteger(v)&&v>=1&&v<=12:t==='bool'?typeof v==='boolean':t==='str'?(typeof v==='string'||typeof v==='number')&&String(v).length<=24:v&&typeof v==='object'&&typeof v.part==='string'&&(v.index===undefined||Number.isInteger(v.index)&&v.index>=0)&&(v.component===undefined||!!byId[v.component]);
    if(!ok)err(at+'.args.'+k,'move-arg',k+' is '+(Array.isArray(t)?'one of '+t.join(', '):t==='ref'?'a part: {part, index, component?} (a component of this board)':t==='int'?'a whole number 1 to 12':t==='bool'?'true or false':t==='str'?'a text of at most 24 characters':t==='hue'?'a hue ('+HUES.join(', ')+') or a key of the board\'s referents':t==='fill-to'?'the place that asked: {text: id} (a text of the board), {slot: name} (header, footer, a text slot) or {component, part?, index?}':'a number'),'Fix '+k+'.')}}
  if(a.update&&def){try{cat.C.validate({type:def.type,variant:def.variant,values:refValues({...(w.values||{}),...a.update},spec)})}catch(e){err(at+'.update','refused','canvas.js refuses the new values: '+e.message,'Keep the update inside the component\'s params and limits.')}}
  if(a.state&&!def.states.includes(strip(a.state,'state')))err(at+'.state','state',def.type+' takes no state '+a.state,'It takes: '+def.states.join(', ')+'.');
  // revealed on a figure target is a practice state (D5): a Learn board's figures refuse it
  if(a.move&&strip(a.move,'move')==='targetState'&&a.args?.state==='revealed'&&def.type!=='control'&&spec.context!=='context:practice')err(at+'.args.state','context','revealed on a figure target is for a practice board only','Give the board context: context:practice, or show the answer another way (judge, a note).');
 }

 // ---- render: mount a spec through canvas.js and measure it
 // a board's words. On a practice board each a/b in them is stacked (Books' B242, 11 Dec 2026: G4 Q867's "3/4 = 6/8" under the
 // sheets was flat): Canvas's own .cc-fraction, the words' content still reading a/b (the slash set at no size, out of the grid)
 // a ? in a board's words is the unknown the board asks for (Mahesh's note 3): it is marked data-cc-unknown, where fillUnknown / fillLabel land
 function fracWords(p,text,stack){fracWords0(p,text,stack);const doc=p.ownerDocument,w=doc.createTreeWalker(p,4),qs=[];for(let n=w.nextNode();n;n=w.nextNode())if(n.textContent.includes('?'))qs.push(n);
  for(const n of qs){const bits=n.textContent.split(/(\?)/),fr=doc.createDocumentFragment();for(const b of bits){if(b==='?'){const u=doc.createElement('span');u.dataset.ccUnknown='';u.textContent='?';fr.append(u)}else if(b)fr.append(b)}n.replaceWith(fr)}}
 function fracWords0(p,text,stack){const parts=String(text).split(/(\d+\/\d+)/);if(!stack||parts.length<2){p.textContent=text;return}
  // words that are only mathematics (1/9 > 1/11, 2/3 = 4/6) are marked: the answer being read, drawn big (canvas.css, Books' B251)
  if(/^[\d\s\/=<>+×÷−-]+$/.test(String(text)))p.dataset.ccMaths=''
  const el=(tag,cl,t)=>{const e=p.ownerDocument.createElement(tag);if(cl)e.className=cl;if(t!==undefined)e.textContent=t;return e};
  for(const part of parts){const f=/^(\d+)\/(\d+)$/.exec(part);if(!f){if(part)p.append(part);continue}
   const x=el('span','cc-fraction cc-in-label'),slash=el('i',undefined,'/');slash.style.cssText='position:absolute;font-size:0';x.append(el('span',undefined,f[1]),slash,el('span',undefined,f[2]));p.append(x)}}
 // a comparison written on a practice board ("1/3 > 1/8"): the fractions first, then room opens between them and each sign scales in
 // (Books B007, 11 Dec 2026)
 const COMPARISON=/^\d+\/\d+( [<>=] \d+\/\d+)+$/;
 async function signsIn(p,C){const T=C._kit,D=T.reduced()?0:T.token(p,'--cc-morph');if(!D||!p.animate)return;
  const signs=[...p.childNodes].filter(n=>n.nodeType===3&&/[<>=]/.test(n.textContent)).map(n=>{const s=p.ownerDocument.createElement('span');s.className='cc-sign';s.style.cssText='display:inline-block;white-space:pre;overflow:hidden;vertical-align:middle';n.replaceWith(s);s.append(n);return s});
  const wide=signs.map(s=>s.getBoundingClientRect().width/(p.getBoundingClientRect().width/p.offsetWidth||1));signs.forEach(s=>{s.style.width='0px';s.style.opacity='0'});
  await new Promise(r=>T.timeout(r,T.token(p,'--cc-enter')));
  await Promise.all(signs.map((s,i)=>T.run(s,[{width:'0px'},{width:wide[i]+'px'}],{duration:D,easing:T.ease(p,'--cc-ease-move')}).then(()=>{s.style.width=wide[i]+'px'})));
  C.sfx.play('pop');await Promise.all(signs.map(s=>{s.style.overflow='visible';s.style.opacity='';return T.run(s,[{opacity:0,scale:'.2'},{opacity:1,scale:'1.25',offset:.7},{opacity:1,scale:'1'}],{duration:T.token(p,'--cc-enter')*1.5,easing:T.ease(p,'--cc-ease-out')})}));
  signs.forEach(s=>{s.style.width=''})}
 // a widget's board is balanced (applet-design-16; 12 Dec 2026, seat test 2, C3): on its layout (P05, W01) the content of each column's
 // slots (the header and footer aside) is packed one region gap apart and the whole centred in the column, so a slot that is not full
 // leaves no empty half. What a slot holds is measured as drawn: a figure by its drawing (its SVG's content, hidden parts included, never
 // its frame), anything else by its box; a part kept hidden keeps its room, a control taken out (display none) gives it back. It runs as the
 // board is drawn and again as each step comes to rest: content moves off centre only to make room for what comes in or goes, gliding there
 // over --cc-morph, and the next step starts once it is still. A column that would overflow is left as its layout lays it.
 const BALANCED=new Set(['P05','W01']);
 async function balance(board,L,slotEl,C,glide){if(!BALANCED.has(board.dataset.layout)||!board.isConnected)return;
  const B=board.getBoundingClientRect();if(!B.width)return;const k=B.width/(board.offsetWidth||924)||1,T=C._kit,G=T.token(board,'--cc-gap-region')||40;
  const shown=e=>e.getClientRects().length>0;
  const extent=slot=>{let t=Infinity,b=-Infinity;const add=r=>{if(r&&r.height>0&&r.width>0){t=Math.min(t,r.top);b=Math.max(b,r.bottom)}};
   for(const c of slot.children){if(!shown(c)||c.matches('.cc-numpad-callout'))continue;const svgs=[...c.querySelectorAll('svg')].filter(v=>!v.ownerSVGElement&&!v.closest('.cc-numpad-callout')&&shown(v)),big=svgs.filter(v=>v.getBoundingClientRect().height>c.getBoundingClientRect().height*.5);
    if(!big.length){add(c.getBoundingClientRect());continue}
    for(const v of big){let bb=null;try{bb=v.getBBox()}catch(e){}const m=v.getScreenCTM();if(!bb||!m||!bb.height)continue;const ys=[[bb.x,bb.y],[bb.x+bb.width,bb.y+bb.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m).y);add({top:Math.min(...ys),bottom:Math.max(...ys),width:1,height:Math.abs(ys[1]-ys[0])})}
    for(const e of c.querySelectorAll('*'))if(!e.closest('svg')&&!e.children.length&&!e.closest('.cc-numpad-callout')&&e.textContent.trim()&&shown(e))add(e.getBoundingClientRect())}
   return t<b?{top:t,bottom:b}:null};
  const names=Object.keys(L.slots).filter(n=>n!=='header'&&n!=='footer'&&slotEl[n]),cols=[];
  for(const n of names){const[x,,w]=L.slots[n].box;let c=cols.find(c=>x<c.x1-.5&&x+w>c.x0+.5);if(!c)cols.push(c={x0:x,x1:x+w,ns:[]});c.x0=Math.min(c.x0,x);c.x1=Math.max(c.x1,x+w);c.ns.push(n)}
  const moves=[],still=T.reduced()||!glide;
  for(const c of cols){const ns=c.ns.sort((a,b)=>L.slots[a].box[1]-L.slots[b].box[1]),top=Math.min(...ns.map(n=>L.slots[n].box[1])),bot=Math.max(...ns.map(n=>L.slots[n].box[1]+L.slots[n].box[3]));
   const held=ns.map(n=>{const el=slotEl[n],r=el.getBoundingClientRect(),e=extent(el),dy0=parseFloat((el.style.translate||'0px 0px').split(' ')[1])||0;return e&&{n,el,dy0,rel:(e.top-r.top)/k,h:(e.bottom-e.top)/k}}).filter(Boolean);
   if(!held.length)continue;const total=held.reduce((a,h)=>a+h.h,0)+G*(held.length-1);if(total>bot-top+.5)continue;
   let at=top+(bot-top-total)/2;for(const h of held){const dy=Math.round((at-(L.slots[h.n].box[1]+h.rel))*100)/100;if(Math.abs(dy-h.dy0)>.5)moves.push([h.el,dy]);at+=h.h+G}}
  if(!moves.length)return;const D=still?0:T.token(board,'--cc-morph');
  for(const[el,dy]of moves){el.style.transition=D?'translate '+D+'ms '+(T.ease(board,'--cc-ease-move')||'ease'):'';el.style.translate='0px '+dy+'px'}
  if(D)await new Promise(r=>T.timeout(r,D+20));for(const[el]of moves)el.style.transition=''}
 function render(host,spec,cat,opts={}){
  const C=cat.C,errors=validate(spec,cat).filter(e=>e.code!=='fit-estimate');
  if(errors.length){if(opts.showRefusal!==false)host.replaceChildren(refusal(errors));return{ok:false,errors,fit:[]}}
  const L=zoned(cat.components.layouts[spec.layout],spec),doc=host.ownerDocument;
  const viewport=doc.createElement('div');viewport.className='cc-viewport';
  const board=doc.createElement('section');board.className='cc-board';Object.assign(board.dataset,{layout:strip(spec.layout,'layout'),band:strip(spec.band,'band'),boardKind:strip(spec.kind||'board-kind:practice','board-kind'),claim:spec.claim||spec.title||''});
  // the Practice product's board: the spec's context, or the host's (opts.context 'practice'); never inferred from board-kind:practice
  if(spec.context==='context:practice'||opts.context==='practice'||opts.context==='context:practice')board.dataset.context='practice';
  viewport.append(board);host.replaceChildren(viewport);
  const slotEl={},handles={},hostEl={};Object.defineProperty(handles,'__host',{value:hostEl});
  for(const[name,s]of Object.entries(L.slots)){const d=doc.createElement('div');d.className='cc-slot';d.dataset.slot=name;const[x,y,w,h]=s.box;Object.assign(d.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',display:'flex',alignItems:'center',justifyContent:'center'});board.append(d);slotEl[name]=d}
  for(const t of spec.text||[]){const p=doc.createElement('p');p.className=t.class||'cc-label';fracWords(p,t.text,board.dataset.context==='practice');if(t.id)p.dataset.text=t.id;slotEl[t.slot].append(p)}
  for(const k of['header','footer'])if(spec[k]!==undefined&&slotEl[k]&&!slotEl[k].childNodes.length){const p=doc.createElement('p');p.className='cc-label cc-board-'+k;p.dataset.text=k;if(k==='header')p.dataset.hue='violet';fracWords(p,spec[k],board.dataset.context==='practice');slotEl[k].append(p)}
  for(const w of spec.components){const def=cat.components.components[w.component],layered=!w.inPlace&&spec.components.some(x=>x.slot===w.slot&&x.layer==='over'),shared=!w.inPlace&&!layered&&spec.components.filter(x=>x.slot===w.slot&&!x.inPlace).length>1;let host2=slotEl[w.slot];
   if(w.inPlace){host2=doc.createElement('div');host2.className='cc-in-place';host2.dataset.ccInPlace=w.inPlace.component;slotEl[w.slot].append(host2)}
   else if(!layered&&!shared&&spec.components.some(x=>x.inPlace?.component===w.id)){host2=doc.createElement('div');host2.dataset.ccKeepClear='';Object.assign(host2.style,{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',minWidth:'0'});slotEl[w.slot].append(host2)}   // a model an answer stands on has its own host, so a redraw keeps the answer   // placed on the ? once the board is drawn (inPlace)
   if(layered){host2=doc.createElement('div');Object.assign(host2.style,{position:'absolute',inset:'0',display:'flex',alignItems:'center',justifyContent:'center'});if(w.layer){host2.dataset.ccLayer='over';host2.style.pointerEvents='none'}slotEl[w.slot].append(host2)}
   // an option row: option cards that share a slot lie in a row, as the recipes say (P01, P05, I04); other shared slots stack
   const row=spec.components.filter(x=>x.slot===w.slot).every(x=>x.component==='variant:control.option')||claimRow(spec,w.slot);
   if(shared){Object.assign(slotEl[w.slot].style,row?{gap:'24px',flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center'}:{gap:'14px',flexDirection:'column',alignItems:'stretch'});host2=doc.createElement('div');host2.style.minWidth='0';slotEl[w.slot].append(host2)}
   // an answer box gets its Check button beside it, outside what the component redraws
   const isBox=def.type==='control'&&(def.variant==='input'||def.variant==='numpad'||def.variant==='fraction-pad'),box=isBox?doc.createElement('div'):null;if(box){box.style.cssText=def.variant!=='input'?'display:flex;flex-direction:row;align-items:center;justify-content:center;gap:16px;width:100%':'display:flex;flex-direction:column;align-items:center;gap:10px;width:100%';const inner=doc.createElement('div');if(def.variant==='input')inner.style.width='100%';box.append(inner);host2.append(box)}
   // a tutored board (Learn: no context:practice) gives its answer boxes no Check (11 Dec 2026, Mahesh's note 6): check is false there, and the act is the answer
   const learn=spec.context!=='context:practice',vals=fitValues(w,def,spec,L.slots,C),boxVals=learn&&def.type==='control'&&def.variant==='numpad'&&vals.check===undefined?{...vals,check:false}:vals;
   handles[w.id]=C.createComponent(box?box.firstChild:host2,{type:def.type,variant:def.variant,values:boxVals,...(w.state?{state:strip(w.state,'state')}:{})});
   host2.dataset.instance=w.id;if(w.role)host2.dataset.info=strip(w.role,'info');if(w.focus===true)host2.dataset.focus='';hostEl[w.id]=host2;fill(host2);if(w.hiddenParts?.length){host2.ccHidden=w.hiddenParts.map(x=>({part:x.part,index:x.index===undefined?null:new Set([].concat(x.index))}));hideParts(host2)}{const h=handles[w.id],set=h.setState.bind(h);h.setState=st=>{const r=set(st);fill(host2);hideParts(host2);return r}} // a state redraws the figure: keep it filling its slot, as after an update
   if(def.type==='control'&&def.variant==='option'){host2.ccTargetKind='option';hideParts(host2)}
   if(w.options)markOptions(host2,w);if(w.choosable)markChoosable(host2,w.choosable);if(w.hidden){host2.style.visibility='hidden';host2.dataset.hidden='';if(def.type==='control'&&host2!==slotEl[w.slot])host2.style.display='none'}
   // an answer control raises cc:act as a learner's act: an option chosen, a value entered
   if(def.type==='control'&&def.variant==='option')host2.addEventListener('click',e=>{if(e.target.closest('button'))host2.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'choose',args:{component:w.id}}}))});
   // a number pad with check:false has no Check button: what the pad puts in (✓, or answer as it is typed) is the answer, raised as enter; judged:true when the pad judged it itself
   if(def.type==='control'&&def.variant==='numpad'&&handles[w.id].getConfig().values.check===false)host2.addEventListener('cc:act',e=>{if(e.detail?.variant!=='numpad'||e.detail.interaction!=='fill')return;const v=String(e.detail.args?.value??'').trim();if(v)host2.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'enter',args:{component:w.id,value:v,number:Number(v),...(e.detail.args.right!==undefined?{judged:true}:{})}}}))});
   // (practice) a number pad's box is checked by its Check button (the pad's ✓ only puts the number in)
   else if(def.type==='control'&&def.variant==='numpad'){const enter=()=>{const v=String(handles[w.id].getValue()??'').trim();if(!v){host2.querySelector('.cc-numpad-box')?.focus();return}host2.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'enter',args:{component:w.id,value:v,number:Number(v)}}}))};
    const b=doc.createElement('button');b.type='button';b.className='cc-button';b.dataset.variant='primary';b.dataset.ccPart='check';b.textContent='Check';b.addEventListener('click',enter);box.append(b)}
   // a fraction pad raises enter {value '3/4' or '1 3/4', whole, top, bottom, number}: on a tutored board once its boxes are all full (each put in), on a
   // practice board by its Check button (an empty box takes the focus instead)
   if(def.type==='control'&&def.variant==='fraction-pad'){const enter=()=>{const v=handles[w.id].getConfig().values,need=[...(v.mixed?['whole']:[]),'top','bottom'].find(k=>String(v[k]??'')==='');if(need&&!(need==='whole'&&v.top!==''&&v.bottom!=='')){host2.querySelector('[data-box="'+need+'"] button,button[data-box="'+need+'"]')?.focus();return}
     const whole=v.mixed&&v.whole!==''?Number(v.whole):0,top=Number(v.top),bottom=Number(v.bottom),args={component:w.id,value:handles[w.id].getValue(),top,bottom,number:bottom?whole+top/bottom:null};if(v.mixed)args.whole=whole;
     host2.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'enter',args}}))};
    if(learn)host2.addEventListener('cc:act',e=>{if(e.detail?.variant!=='fraction-pad'||e.detail.interaction!=='fill')return;const v=handles[w.id].getConfig().values;if([...(v.mixed?['whole']:[]),'top','bottom'].every(k=>String(v[k]??'')!==''))enter()});
    else{const b=doc.createElement('button');b.type='button';b.className='cc-button';b.dataset.variant='primary';b.dataset.ccPart='check';b.textContent='Check';b.addEventListener('click',enter);box.append(b)}}
   // an answer box is checked by Enter, and on a practice board by its Check button too, the button the learner can see
   // on a tutored board an answer is judged once: Enter again on the value just entered, untouched, is not a second try (12 Dec 2026, seat test 2, C2)
   if(def.type==='control'&&def.variant==='input'){let sent=null;if(learn)host2.addEventListener('input',()=>{sent=null});const enter=()=>{const i=host2.querySelector('input'),v=i?.value??'';if(!String(v).trim()){i?.focus();return}if(learn){if(v===sent)return;sent=v}host2.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'enter',args:{component:w.id,value:v,number:Number(v)}}}))};
    host2.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();enter()}});
    const dress=()=>{const i=host2.querySelector('input');if(i&&!i.placeholder){i.placeholder='?';i.inputMode='numeric';i.setAttribute('aria-label','Your answer')}};dress();new MutationObserver(dress).observe(host2,{childList:true,subtree:true});
    if(!learn){const b=doc.createElement('button');b.type='button';b.className='cc-button';b.dataset.variant='primary';b.dataset.ccPart='check';b.textContent='Check';b.addEventListener('click',enter);box.append(b)}}}
  for(const w of spec.components.filter(x=>x.layer==='over'))layer(w,spec.components.find(x=>x!==w&&x.slot===w.slot),hostEl);
  // a tutored board's number pad (no Check) answers where the working asks: its box stands on the working's ? in its slot (the last line there with a
  // ?), the room of a learner target, kept there as the working glides, so no empty box stands under the working (13 Dec 2026, seat test 3, W5)
  const padsOn=spec.context==='context:practice'?[]:spec.components.filter(w=>!w.inPlace&&w.component==='variant:control.numpad'&&handles[w.id]?.getConfig().values.check===false).map(w=>{const ex=spec.components.filter(x=>x.slot===w.slot&&x.component==='variant:content.expression'&&(x.values?.items||[]).some(t=>/\?/.test(String(t)))).pop();return ex&&{w,ex}}).filter(Boolean);
  let padRaf=0;const anchorPads=()=>{for(const{w,ex}of padsOn){const h=hostEl[w.id],q=hostEl[ex.id]?.querySelector('.cc-blank,[data-cc-unknown]'),sl=slotEl[w.slot];if(!h)continue;if(!h.dataset.ccOnUnknown){h.dataset.ccOnUnknown=ex.id;Object.assign(h.style,{position:'absolute',zIndex:'2',left:'0',top:'0'})}
    if(!q||!q.getClientRects().length||!h.getClientRects().length||!board.isConnected)continue;const k=board.getBoundingClientRect().width/(board.offsetWidth||1)||1,r=q.getBoundingClientRect(),hit=C._kit?.token?.(board,'--cc-hit')||PAD_ON_HIT,W=Math.max(r.width/k,hit),H=Math.max(r.height/k,hit);
    // moved by what it is off the ?, centre to centre, as drawn: a glide that carries the column (a transform) is taken in as it plays
    if(!(Math.abs(parseFloat(h.style.width)-W)<=.5&&Math.abs(parseFloat(h.style.height)-H)<=.5))Object.assign(h.style,{width:W.toFixed(1)+'px',height:H.toFixed(1)+'px'});const b=h.getBoundingClientRect(),dx=(r.left+r.width/2-b.left-b.width/2)/k,dy=(r.top+r.height/2-b.top-b.height/2)/k;
    if(Math.abs(dx)>.3||Math.abs(dy)>.3)Object.assign(h.style,{left:((parseFloat(h.style.left)||0)+dx).toFixed(1)+'px',top:((parseFloat(h.style.top)||0)+dy).toFixed(1)+'px'})}
   padRaf=typeof requestAnimationFrame==='function'?requestAnimationFrame(anchorPads):0};if(padsOn.length)anchorPads();
  for(const w of spec.components.filter(x=>x.inPlace))inPlace(w,hostEl,slotEl,cat.limits.fit.hit[spec.band]||44);   // a pad that names its place (C3)
  const unmount=C.mount(viewport);balance(board,L,slotEl,C,false);requestAnimationFrame?.(()=>balance(board,L,slotEl,C,false));
  const rest=async(s,o)=>{await play(s,{...opts,...o},spec,cat,handles,slotEl,board);await balance(board,L,slotEl,C,true)};   // each step comes to rest balanced (C3)
  const player={ok:true,errors:[],handles,hostEl,board,viewport,slot:n=>slotEl[n],fit:[],
   measure:()=>player.fit=measure(spec,cat,board,slotEl),
   play:(id,o={})=>o.silent?quiet(()=>rest(spec.steps.find(s=>s.id===id),o),cat.C.sfx):rest(spec.steps.find(s=>s.id===id),o),
   // a replay to an earlier step (applet-canvas-16): every step before it plays as the video plays it, at once and in silence, so the board
   // stands as it did when that step began; nothing sounds while nobody is watching, and sound and motion come back as they were
   async playTo(id,o={}){const k=(spec.steps||[]).findIndex(s=>s.id===id);if(k<0)throw Error('No step '+id);const C=cat.C,was=C.host?.()?.reducedMotion??null;C.host?.({reducedMotion:true});
    try{await quiet(async()=>{for(const s of spec.steps.slice(0,k))await rest(s,{...o,mode:'video',onLine:()=>{},hold:0})},cat.C.sfx)}finally{C.host?.({reducedMotion:was})}},
   async playAll(o={}){for(const s of spec.steps||[]){if(o.signal?.aborted)return;await rest(s,o)}},
   destroy(){if(padRaf)cancelAnimationFrame(padRaf);unmount();for(const h of Object.values(handles))h.destroy();host.replaceChildren()}};
  return player;
 }
 // an overlay and the drawing under it share one frame: the union of the drawing's frame and the overlay's, placed at [x, y, scale] in it;
 // each host keeps it (data-cc-frame, in its own coordinates) and canvas.js puts it back on every redraw. Only the overlay's buttons take taps.
 // a typed answer in place: its host stands on the ? of the component it names, its box the ?'s place and at least its own size (the ?
 // reserves that room from the first frame, so nothing moves when the box comes); the ? hides under the box while the box shows, and
 // takes the value when the answer is right (landInPlace). Placed again as the slot resizes or the box is shown or hidden
 // play with sound off, and put sound back as it was however the play ends
 async function quiet(f,sx){const was=sx?.on;sx?.set(false);try{return await f()}finally{sx?.set(was!==false)}}
 function inPlace(w,hostEl,slotEl,hit){const h=hostEl[w.id],t=hostEl[w.inPlace.component],slot=slotEl[w.slot];if(!h||!t)return;
  const blank=()=>[...t.querySelectorAll('[data-cc-unknown],.cc-blank:not([data-cc-filled]),svg text:not([data-cc-filled])')].filter(e=>e.matches('[data-cc-unknown],.cc-blank')||e.textContent.trim()==='?')[w.inPlace.index||0],   // a drawing's ? may be its plain text (a part-whole's unknown part)
 nat=(()=>{const d=h.style.display,v=h.style.visibility;h.style.visibility='hidden';h.style.display='';const r={w:h.offsetWidth,h:h.offsetHeight};h.style.display=d;h.style.visibility=v;return r})();let u0=null;   // its own size, measured even while it waits hidden
 
  const place=()=>{if(h.dataset.ccLanded!==undefined)return;const u=blank()||u0;if(!u)return;u0=u;
   if(!u.namespaceURI?.endsWith('svg')&&!u.dataset.ccReserved){u.dataset.ccReserved='';u.style.minWidth=Math.max(nat.w,hit)+'px';u.style.minHeight=Math.max(nat.h,hit)+'px'}
   const sr=slot.getBoundingClientRect(),k=sr.width/(slot.offsetWidth||sr.width)||1,r=u.getBoundingClientRect(),wd=Math.max(r.width/k,nat.w,hit),ht=Math.max(r.height/k,nat.h,hit);   // at least the band's hit target
   Object.assign(h.style,{left:((r.left-sr.left)/k+r.width/k/2-wd/2).toFixed(1)+'px',top:((r.top-sr.top)/k+r.height/k/2-ht/2).toFixed(1)+'px',width:wd.toFixed(1)+'px',height:ht.toFixed(1)+'px'});
   const shown=h.style.display!=='none'&&h.style.visibility!=='hidden'&&h.dataset.hidden===undefined&&t.style.visibility!=='hidden'&&t.style.display!=='none';u.style.visibility=shown?'hidden':''};
  let last='';const mo=new MutationObserver(()=>{const k=[h,t].map(e=>e.style.display+'|'+e.style.visibility+'|'+(e.dataset.hidden??'')).join('/');if(k!==last){last=k;place()}});
  mo.observe(h,{attributes:true,attributeFilter:['style','data-hidden']});mo.observe(t,{attributes:true,attributeFilter:['style','data-hidden']});
  new MutationObserver(()=>place()).observe(t,{childList:true});if(global.ResizeObserver)new ResizeObserver(place).observe(slot);h.ccPlace=place;   // a redraw of the model: on its new ? again
  h.ccBlank=()=>u0||blank();place()}
 // the right answer lands in the ? it stood on: the box shows correct for a beat, then the value takes the ?'s place and the box leaves
 async function landInPlace(w,value,hostEl,cat,beat=true){const h=hostEl[w?.id];if(!h||h.dataset.ccLanded!==undefined)return;const u=h.ccBlank?.();if(!u||value===undefined||value===null||String(value).trim()==='')return;
  if(beat)await new Promise(r=>setTimeout(r,parseFloat(getComputedStyle(h).getPropertyValue('--cc-beat'))||450));
  h.dataset.ccLanded='';u.style.visibility='';h.style.display='none';try{await cat.C.fillUnknown([],{to:u,text:String(value),sound:false})}catch(e){u.textContent=String(value)}}
 function layer(w,under,hostEl){const ov=hostEl[w.id],un=under&&hostEl[under.id],sa=un?.querySelector('svg'),sb=ov?.querySelector('svg');if(!sa||!sb)return;
  const[x,y,k]=w.at||[0,0,1],a=sa.viewBox.baseVal,b=sb.viewBox.baseVal,bx=x+b.x*k,by=y+b.y*k,x0=Math.min(a.x,bx),y0=Math.min(a.y,by),x1=Math.max(a.x+a.width,bx+b.width*k),y1=Math.max(a.y+a.height,by+b.height*k),r=n=>+n.toFixed(2);
  un.dataset.ccFrame=[x0,y0,x1-x0,y1-y0].map(r).join(' ');ov.dataset.ccFrame=[(x0-x)/k,(y0-y)/k,(x1-x0)/k,(y1-y0)/k].map(r).join(' ');
  sa.setAttribute('viewBox',un.dataset.ccFrame);sb.setAttribute('viewBox',ov.dataset.ccFrame);for(const s of[sa,sb])s.style.overflow='visible';sb.querySelectorAll('.cc-svg-button,[data-cc-part=target]').forEach(e=>e.style.pointerEvents='auto');
  sb.querySelectorAll('[data-cc-part=target][data-cc-target=thing]').forEach(e=>e.dataset.ccOver='drawing')}   // a thing's disc over the model's own art: canvas.css keeps it see-through
 // parts that start hidden (a component's hiddenParts: [{part, index}]): they wait unseen, through any redraw, until a move that brings a part
 // in (appear, fadeIn, bringIn, glide, arc, draw …) names them; index omitted hides every part of that name
 function hideParts(host){if(host.ccTargetKind)host.querySelectorAll('.cc-choice,[data-cc-part=choice]').forEach(b=>{b.dataset.ccTarget=host.ccTargetKind});if(host.ccOptions)markOptions(host,{options:host.ccOptions});if(host.ccNotes?.length&&!host.querySelector('[data-cc-part=note],[data-cc-part=end-line],[data-cc-part=mark-brace],[data-cc-part=mark-outline],[data-cc-part=guide-line]'))redrawNotes(host);for(const h of host.ccHidden||[]){const all=[...host.querySelectorAll('[data-cc-part="'+h.part+'"]')];all.forEach((e,i)=>{if(h.index===null||h.index.has(i)){e.style.visibility='hidden';e.dataset.ccHiddenPart=''}})}}
 function redrawNotes(host){const C=global.ContentCanvas;for(const n of host.ccNotes){const all=[...host.querySelectorAll(n.part?sel(n.part):'svg')],els=n.grp?all.filter((e,i)=>n.grp.includes(e.dataset.i!==undefined?+e.dataset.i:i)):n.idx?all.filter((_,i)=>n.idx.includes(i)):all;if(!els.length)continue;try{const p=n.mv==='note'?C.note(els,{text:n.args.text??'',role:n.args.role||'label',place:n.args.place||'beside',sound:false}):n.mv==='endLine'?C.endLine(els,{axis:n.args.axis||'auto',sound:false}):MOVES[n.mv](C,els,{...n.args,sound:false},[],n.find);p.then(e=>{e?.getAnimations?.().forEach(x=>x.finish())})}catch(e){}}}
 function unhide(host,els){if(!host.ccHidden)return;for(const e of els){const n=e.dataset?.ccPart,hs=host.ccHidden.filter(h=>h.part===n);if(!hs.length)continue;const all=[...host.querySelectorAll(sel(n))],i=all.indexOf(e);for(const h of hs){if(h.index===null)h.index=new Set(all.keys());h.index.delete(i)}}}
 // typed answers, and the ? a component draws (C3): an item or value that is exactly ?, and a part-whole's unknownIndex
 const TYPED=/^variant:control\.(numpad|fraction-pad|input)$/;
 function unknowns(w,spec){let n=0;const walk=v=>{if(v==='?')n++;else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')Object.values(v).forEach(walk)};walk(w?.values||{});if(Number.isInteger(w?.values?.unknownIndex)&&w.values.unknownIndex>=0)n++;
  // a working draws its ? in its steps: a token whose text is ? in the ops a step plays on it (newline 'q=?')
  for(const st of spec?.steps||[])for(const a of[].concat(st.do||[]))if(a?.component===w?.id&&a.args?.ops)JSON.stringify(a.args.ops).replace(/(?:^|[\s"])(?:[A-Za-z]\w*=)?~?\?(?=[\s"])/g,()=>{n++;return''});return n}
 // the selector for a part name or a list of them: a list's parts are counted together, in drawing order
 function sel(p){return[].concat(p).map(n=>'[data-cc-part="'+n+'"]').join(',')}
 function fill(slot){const f=slot.querySelector(':scope > .cc-component-frame');if(f){const pic=slot.dataset.ccChoosable!==undefined;f.style.width='100%';f.style.height=pic?'auto':'100%';const svg=f.querySelector(':scope > svg');if(svg){svg.style.width='100%';svg.style.height=pic?'auto':'100%';svg.style.maxHeight=pic?'100%':'';svg.style.display=pic?'block':''}
  // a choosable picture is drawn at its own height and stands on its slot's floor, its letter just under it; its frame is the picture's box,
  // so the hover, focus and judged rings go round the picture, not round the empty slot above it
  if(pic){slot.style.alignItems='flex-end';f.style.maxHeight='100%'}}}
 // a choosable component is one answer of answer:choose as a whole (a picture of S04/S05): a tap, Enter or Space on it chooses it, and the
 // step's right names its id (component == "pic-b")
 function markChoosable(host,name){host.dataset.ccChoosable='';host.setAttribute('role','button');if(typeof name==='string')host.setAttribute('aria-label',name);host.setAttribute('tabindex','0');host.style.cursor='pointer';
  const choose=()=>host.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'choose',args:{}}}));host.addEventListener('click',choose);host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});fill(host)}
 // options are marked again after each redraw (as hidden parts are hidden again): a part already marked keeps its listeners, a part drawn
// without pointer events takes them. A pick keeps no state: a pick that adds, toggles or is judged per part is a gesture step (expect.gesture).
function markOptions(slot,w){slot.ccOptions=w.options;slot.querySelectorAll('[data-cc-part="'+w.options+'"]').forEach((el,i)=>{if(el.hasAttribute('data-cc-option'))return;el.setAttribute('data-cc-option',String(i));if(!el.dataset.ccTarget)el.dataset.ccTarget=PART_KIND[w.options]||'zone';el.style.pointerEvents='auto';el.setAttribute('tabindex','0');el.setAttribute('role','button');el.style.cursor='pointer';
  const pick=()=>slot.dispatchEvent(new CustomEvent('cc:act',{bubbles:true,detail:{interaction:'pick',args:{part:i}}}));el.addEventListener('click',pick);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}})})}
 // the fit, measured on the mounted board in board units: text at least the micro size, learner targets at least the hit target, nothing past its slot
 function measure(spec,cat,board,slotEl){
  const F=[],scale=Number(board.dataset.scale)||board.getBoundingClientRect().width/924,min=cat.limits.fit.minText,hit=cat.limits.fit.hit[spec.band];
  const learnerOn=new Set((spec.steps||[]).filter(s=>s.by==='by:learner').map(s=>s.expect?.component)),tapped={};
  for(const s of spec.steps||[])if(s.by==='by:learner'&&s.expect?.gesture&&s.expect.part)[].concat(s.expect.part).forEach(p=>(tapped[s.expect.component]||=new Set()).add(p)); // a gesture step's parts are tap targets too
  for(const w of spec.components){const slot=slotEl[w.slot],sb=slot.getBoundingClientRect(),at='$.components['+spec.components.indexOf(w)+']';let small=null;
   for(const t of slot.querySelectorAll('text,tspan,.cc-label,.cc-body,p,span,button,output,label')){if(!t.textContent.trim()||t.closest('[aria-hidden=true]'))continue;const r=t.getBoundingClientRect();if(!r.width)continue;
    const svg=t.ownerSVGElement,fs=parseFloat(getComputedStyle(t).fontSize)||0,k=svg?svg.getBoundingClientRect().width/(svg.viewBox.baseVal?.width||svg.getBoundingClientRect().width):1,size=fs*k/scale;
    if(size&&size<min-.05&&(!small||size<small.size))small={size,text:t.textContent.trim().slice(0,24)}}
   if(small)F.push({path:at,code:'fit-text',message:'"'+small.text+'" draws at '+small.size.toFixed(1)+' board units in slot '+w.slot+'; the minimum is '+min,fix:'Give the component a larger slot (a one-model layout), or fewer parts so its labels draw larger.'});
   const frame=slot.querySelector('.cc-component-frame svg,.cc-component-frame')||slot.firstElementChild;if(frame){const fr=[frame,...frame.children].map(e=>e.getBoundingClientRect()).reduce((a,r)=>({width:Math.max(a.width,r.width),height:Math.max(a.height,r.height)}),{width:0,height:0});   // the frame, or what it holds when that overruns it (a control at the tap minimum)
    if(fr.width>sb.width+2||fr.height>sb.height+2)F.push({path:at,code:'fit-overflow',message:w.id+' draws '+Math.round(fr.width/scale)+' x '+Math.round(fr.height/scale)+' in a '+Math.round(sb.width/scale)+' x '+Math.round(sb.height/scale)+' slot',fix:'Use a larger slot or smaller values.'})}
   if(learnerOn.has(w.id)){let least=null;for(const el of (w.inPlace&&slot.querySelector('[data-instance="'+w.id+'"]')||slot).querySelectorAll(['button,input,[role=button],[data-cc-option],[tabindex]',...[...(tapped[w.id]||[])].map(p=>'[data-cc-part="'+p+'"]')].join(','))){const r=el.getBoundingClientRect(),m=Math.min(r.width,r.height)/scale;if(r.width&&(least===null||m<least))least=m}
    if(least!==null&&least<hit-.5)F.push({path:at,code:'fit-hit',message:'The smallest part the learner plays on '+w.id+' is '+least.toFixed(1)+' board units; '+spec.band+' needs '+hit,fix:'Use fewer, larger parts or a wider slot.'})}}
  return F;
 }
 // ---- play one step: its line, its acts; a learner step waits (applet) or plays the expected act (video)
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function say(line,step,o,kind='step'){if(!line)return;o.onLine?.(line,step,kind);const r=o.speak?.(line,step);if(r&&typeof r.then==='function')await r;else await wait(o.hold??Math.max(900,words(line)*330))}
 async function act(a,ctx){const{cat,handles,slotEl}=ctx,C=cat.C;
  if(a.sound)C.sfx.play(strip(a.sound,'sound'));
  if(a.text!==undefined){const s=slotEl[a.slot];if(s){s.replaceChildren();const p=document.createElement('p');p.className='cc-label';const stack=!!s.closest('[data-context="practice"]');fracWords(p,a.text,stack);s.append(p);if(stack&&COMPARISON.test(a.text)){p.classList.add('cc-comparison');await signsIn(p,C)}}return}
  const h=handles[a.component];if(!h)return;const slot=slotEl[ctx.spec.components.find(w=>w.id===a.component).slot];
  const own=slot.querySelector('[data-instance="'+a.component+'"]')||(slot.dataset.instance===a.component?slot:null);
  if(a.hide){if(own&&!own.hasAttribute('data-hidden')){own.dataset.hidden='';own.style.visibility='hidden';if(own!==slot&&own.style.display!=='none'&&h.getConfig().type==='control')own.style.display='none'}return}
  const hid=own?.hasAttribute('data-hidden')?own:null;if(hid){hid.removeAttribute('data-hidden');hid.style.visibility='';hid.style.display='';await C.fadeIn([hid])}
  if(a.update){h.update({values:refValues(a.update,ctx.spec)});fill(slot);if(own)hideParts(own)}
  if(a.state)h.setState(strip(a.state,'state'));
  if(a.interaction){await h.interact(strip(a.interaction,'interaction').split('.').slice(1).join('.'),a.args||{});fill(slot);if(own)hideParts(own)}
  // index {group: n (or [n ...]), way?}: the things of the component's own groups (ContentCanvas.groupsOf), matched by their data-i
  const grp=a.index&&typeof a.index==='object'&&!Array.isArray(a.index)&&a.index.group!==undefined?(()=>{const gs=C.groupsOf(h.getConfig(),a.index.way).groups;return[].concat(a.index.group).flatMap(k=>gs[k]||[])})():null;
  // index {where: {field: value}}: the parts whose data fields match (a value a number, a text or a list of them)
  const where=a.index&&typeof a.index==='object'&&!Array.isArray(a.index)&&a.index.where,match=e=>Object.entries(where).every(([k,v])=>[].concat(v).some(x=>String(x)===e.dataset[k]));
  // parts are looked for in the component's own host when it has one: in a slot several components share (an option row), a move on one option
  // card is a move on that card, not on every card in the row (11 Dec 2026: it moved them all)
  if(a.move){const scope=own&&own!==slot?own:slot;let all0=[...scope.querySelectorAll(a.part?sel(a.part):'svg')];if(!a.part&&!all0.length&&own)all0=[own];   // an HTML component named whole (a working line, a card) is its own part
   const all=all0,idx=grp||where?null:a.index===undefined?null:[].concat(a.index),els=where?all.filter(match):grp?all.filter((e,i)=>grp.includes(e.dataset.i!==undefined?+e.dataset.i:i)):idx?all.filter((_,i)=>idx.includes(i)):all,others=all.filter(e=>!els.includes(e)),mv=strip(a.move,'move');
   // to: a part of this component (or of another, named), by its place among the parts of that name
   const find=r=>{if(!r)return null;const w=r.component?ctx.spec.components.find(x=>x.id===r.component):null,sl=w?slotEl[w.slot].querySelector('[data-instance="'+w.id+'"]')||slotEl[w.slot]:scope;return[...sl.querySelectorAll(sel(r.part))][r.index||0]||null};
   if(!KEEPS_HIDDEN.has(mv)&&own&&a.part)unhide(own,els);
   // fillUnknown / fillLabel's to: the place that asked, a text of the board (its id; header, footer), a slot, or a component (or one of its parts)
   const place=r=>{if(!r)return null;const B=slot.closest('.cc-board')||slot;if(r.text!==undefined)return B.querySelector('[data-text="'+r.text+'"]');if(r.slot!==undefined)return slotEl[r.slot]||null;
    const w=ctx.spec.components.find(x=>x.id===r.component),sl=w?slotEl[w.slot]:slot,h0=w?sl.querySelector('[data-instance="'+w.id+'"]')||sl:sl;return r.part?[...h0.querySelectorAll(sel(r.part))][r.index||0]||null:h0};
   // a move on parts this drawing does not draw is refused, named, never played as nothing (13 Dec 2026, seat test 3, W3: a tint on an integer line's tick-label showed nothing and said nothing)
   // an index still {index} points at the learner's part, filled by the act: played without the act it is nothing, not a fault
   if(!els.length&&a.part&&!QUIET_EMPTY.has(mv)&&!/\{\w+\}/.test(JSON.stringify(a.index??''))){const drawn=[...new Set([...scope.querySelectorAll('[data-cc-part]')].map(e=>e.dataset.ccPart))];throw Error(a.move+' on '+(a.component||'the model')+': its drawing has no '+[].concat(a.part).join(', ')+(where?' where '+JSON.stringify(where):idx?' at '+JSON.stringify(idx):'')+' now. It draws '+drawn.join(', ')+'.')}
   if(els.length)await MOVES[mv](C,els,a.args?.hue!==undefined?{...a.args,hue:hueOf(a.args.hue,ctx.spec)}:a.args||{},others,find,place);
   // a note or an end line is kept on the component's host and drawn again, at once, after a redraw (as hidden parts are hidden again)
   const keep=own||slot;if(MARKS.has(mv))(keep.ccNotes||=[]).push({mv,part:a.part,grp,idx:where?els.map(e=>all.indexOf(e)):idx,args:a.args||{},find});if(mv==='unnote'||mv==='unmark')keep.ccNotes=(keep.ccNotes||[]).filter(n=>mv==='unnote'?false:!['braceParts','outlineParts','guideLine'].includes(n.mv)||a.args?.kind&&{brace:'braceParts',outline:'outlineParts',guide:'guideLine'}[a.args.kind]!==n.mv)}
 }
 async function play(step,o,spec,cat,handles,slotEl,board){if(!step)return;const hostEl=handles.__host||{};const ctx={cat,handles,slotEl,spec};o.onStep?.(step);
  // a number pad's open plays as the line starts (the tutor asks for the answer with the pad already open); the rest of do follows the line
  const padOpen=a=>a.interaction&&strip(a.interaction,'interaction').split('.').slice(1).join('.')==='open'&&handles[a.component]?.getConfig().variant==='numpad',early=(step.do||[]).filter(padOpen);
  await Promise.all([...early.map(a=>act(a,ctx)),say(step.line,step,o)]);for(const a of step.do||[])if(!early.includes(a))await act(a,ctx);
  if(step.by!=='by:learner')return;
  const ex=step.expect||{};
  // a video plays the right act (play, or a tap on every right part) and then afterRight, as if the learner had done it
  if(o.mode!=='applet'){const vh=ex.gesture?handles.__host?.[ex.component]||slotEl[spec.components.find(w=>w.id===ex.component)?.slot]:null,vparts=vh?()=>[...vh.querySelectorAll(sel(ex.part))]:null;
   if(ex.play||ex.gesture&&ex.index!==undefined)await demonstrate(step,{...ex,demonstrate:undefined},o,ctx,vparts);else if(ex.demonstrate)for(const a of ex.demonstrate.do||[])await act(ex.gesture?tapFill(a,0,'correct'):a,ctx);
   if(ex.gesture&&ex.index!==undefined){const idx=[].concat(ex.index),i=idx[idx.length-1];if(step.afterRight){await say(step.afterRight.line,step,o,'right');for(const a of step.afterRight.do||[])await act(tapFill(a,i,'correct',idx,dataOf(vparts?.()[i])),ctx)}return}
   {const ip=spec.components.find(x=>x.id===ex.component&&x.inPlace),hv=ip&&handles[ip.id];if(ip)await landInPlace(ip,hv?.getConfig().values.answer||hv?.getValue(),hostEl,cat)}   // a video lands the right value (the pad's answer) in the ? too
   if(step.afterRight){await say(step.afterRight.line,step,o,'right');for(const a of step.afterRight.do||[])await act(a,ctx)}return}
  // a choice is heard from every option, wherever its slot; an act on the model, from the model's slot
  const slot=(ex.answer==='answer:choose'||ex.answer==='answer:choose-many'?null:slotEl[spec.components.find(w=>w.id===ex.component)?.slot])||board;let tries=0;const hostOf=id=>slotEl[spec.components.find(w=>w.id===id)?.slot];
  const noCheck=ex.answer==='answer:number'&&handles[ex.component]?.getConfig().values.check===false,turn=ex.hint||(ex.answer==='answer:number'?(noCheck?'Tap the box and key the number.':'Tap the box, key the number, then press Check.'):ex.answer==='answer:fraction'?(spec.context!=='context:practice'?'Key the top number, then the bottom.':'Key the top number, then the bottom, then press Check.'):ex.answer==='answer:choose'||ex.answer==='answer:choose-many'?'Tap your answer.':'Do it on the picture.');
  // a gesture step lights no frame: its parts are the targets (tapStep arms them: data-cc-target, and on a practice board the first-time cue),
  // and a redraw mid-step would drop the moves respond plays on them
  for(const w of spec.components)if(w.inPlace)hostEl[w.id]?.ccPlace?.();   // in-place fields on their ? as it stands now
  // a working is never set to a state here: a state redraws it, and a working's lines are what its steps wrote (a redraw would wipe them); its own
  // act carries the call to the eye (a grabbed token pulses until it is touched)
  const lit=!ex.gesture&&(ex.answer==='answer:number'||ex.answer==='answer:fraction'||ex.answer==='answer:on-model')&&!/^variant:working\./.test(spec.components.find(w=>w.id===ex.component)?.component||'')?handles[ex.component]:null,padWas=!!hostOf(ex.component)?.querySelector('.cc-numpad-callout');lit?.setState('attention');
  if(padWas)hostOf(ex.component)?.querySelector('.cc-numpad-answer')?.ccPad?.again();   // the attention ring redraws the box: a pad the line opened stands open again, with no second sound
  o.onWait?.({step:step.id,turn});if((ex.answer==='answer:number'||ex.answer==='answer:fraction')&&!hostOf(ex.component)?.querySelector('.cc-numpad-callout'))hostOf(ex.component)?.querySelector('.cc-numpad-box[data-empty],.cc-numpad-box,input')?.focus({preventScroll:true});   // a pad the line opened keeps the focus on its keys
  const done=()=>{lit?.setState('default');o.onWait?.(null)};
  // a choosable picture (S04/S05) takes its verdict on its own host: a ring round the picture and a mark beside it (data-cc-judged), the last
  // choice's mark cleared first; the component's own judge mark would stand on the drawing, over one of its things
  // (practice) Books' one verdict path (9 Dec 2026; verdict_states right and wrong, KIT.27, KIT.64): the application says right or wrong and which
  // part (the act's detail.target: the part, or parts, its act is about), and the board paints that part with judge (the practice paint: canvas.js). A
  // picture judged whole writes nothing on itself (no "✓ Correct" / "× Wrong": the reply is the host's strip, DL-moments); a control keeps its own
  // correct and wrong (its box). Learn is as before
  const prac=!!board?.closest?.('[data-context="practice"]')||spec.context==='context:practice',picture=wid=>!/^(variant:)?control\./.test(spec.components.find(w=>w.id===wid)?.component||'');
  const judge=(wid,st,tg)=>{const T=prac&&tg?tg():[];if(T.length){for(const t of T)try{cat.C.judge(t,st,{sound:false})}catch(x){}return}
   if(!wid)return;const hs=handles.__host||{},el=hs[wid];Object.values(hs).forEach(e=>{if(e?.dataset?.ccJudged)delete e.dataset.ccJudged});
   if(el&&el.dataset.ccChoosable!==undefined){el.dataset.ccJudged=st;return}const h=handles[wid];if(!h)return;if(prac&&picture(wid))return;
   if(/^variant:working\./.test(spec.components.find(w=>w.id===wid)?.component||''))return;   // a working is judged by its act (a wrong drop goes home, a right one is seated) and the reply: a state would redraw it and wipe its lines
   // a component that takes no correct or wrong state still shows the verdict: a ✓ or × beside its drawing (a verdict is never silent)
   const takes=cat.components.components[spec.components.find(w=>w.id===wid)?.component]?.states?.includes(st);if(takes){try{h.setState(st);return}catch(x){}}verdictMark(el||slotEl[spec.components.find(w=>w.id===wid)?.slot],st,cat.C)};
  if(ex.gesture){await tapStep(step,ex,o,ctx,{done,judge,turn});return}
  for(;;){const detail=await new Promise(res=>{const f=e=>{if(e.type==='cc:act'&&(e.detail?.variant==='numpad'||e.detail?.variant==='fraction-pad')&&['open','fill'].includes(e.detail.interaction))return; // a number pad opening or taking a number is not an answer: its Check is
   slot.removeEventListener('cc:act',f);board.removeEventListener('cc:change',f);const from=spec.components.find(w=>handles[w.id]&&hostEl[w.id]?.contains(e.target)&&hostEl[w.id]!==slotEl[w.slot])?.id||spec.components.find(w=>handles[w.id]&&slotEl[w.slot]?.contains(e.target)&&!hostEl[w.id]?.dataset.hidden)?.id;res({...(e.detail||{}),...(from?{from}:{})})};slot.addEventListener('cc:act',f);board.addEventListener('cc:change',f)});
   // (practice) the child's next try starts again (KIT.64): the wrong marks of the try before leave as this one lands
   const tg=prac?()=>{const t=detail.target;return[].concat((typeof t==='function'?t():t)||[]).filter(e=>e?.nodeType===1&&e.isConnected)}:null;if(prac)try{cat.C.unjudge(board.closest('[data-context="practice"]')||board,{only:'wrong'})}catch(x){}   // detail.target (beside the act's args, never in them): a part, parts, or a function that finds them as the verdict is painted; the wrong marks of the try before leave as this act lands (KIT.64)
   const h=handles[ex.component]||(ex.component?null:handles[detail.from]),values=h?.getConfig().values,subject={...detail,component:detail.args?.component??detail.from,values,value:detail.args?.number??h?.getValue(),get groups(){return groupsNow(h)}};
   const right=ex.right===undefined?true:P().test(ex.right,subject)===true;
   if(right){if(detail.interaction&&!['pick','choose','enter'].includes(detail.interaction)&&h){await h.interact(detail.interaction,detail.args||{});const hh=hostEl[ex.component||detail.from];if(hh)hideParts(hh)}
    // a step that takes several acts (every counter dealt, every line cut) waits on until the component's values meet its rule
    if(ex.until&&h&&P().test(ex.until,{values:h.getConfig().values,get groups(){return groupsNow(h)}})!==true)continue;
    done();judge(detail.args?.component??detail.from,'correct',tg);
    const ip=spec.components.find(x=>x.id===ex.component&&x.inPlace);if(ip)landInPlace(ip,detail.args?.value??handles[ip.id]?.getValue(),hostEl,cat);
    // the other options dim to disabled once one is judged right (11 Dec 2026, Mahesh's note 2): a tutored board's own options, never a practice board's
    if(!prac&&(ex.answer==='answer:choose'||ex.answer==='answer:choose-many')){const picked=detail.args?.component??detail.from;for(const w of spec.components)if(w.id!==picked&&/^variant:control\.(option|media-option)$/.test(w.component)&&handles[w.id]&&!hostEl[w.id]?.dataset.hidden)try{handles[w.id].setState('disabled')}catch(x){}}if(!detail.args?.judged)cat.C.sfx.play('right');/* a pad that judged itself has sounded it; the box still settles green */if(step.afterRight){await say(step.afterRight.line,step,o,'right');for(const a of step.afterRight.do||[])await act(a,ctx)}return}
   if(!detail.args?.judged){judge(detail.args?.component??detail.from,'wrong',tg);cat.C.sfx.play('wrong')}tries++;/* a pad that judged as it was typed has shown and sounded its verdict */await say(step.afterWrong?.line,step,o,'wrong');for(const a of wrongActs(step,cat))await act(a,ctx);
   if(tries>=2&&(ex.demonstrate||ex.play)){done();await demonstrate(step,ex,o,ctx);{const ip=spec.components.find(x=>x.id===ex.component&&x.inPlace),hv=ip&&handles[ip.id];if(ip)await landInPlace(ip,hv?.getConfig().values.answer||hv?.getValue(),hostEl,cat,false)}return}o.onWait?.({step:step.id,turn,again:true})}
 }
 // a learner step that waits on a tap on a part. The parts become tap targets (a button role, Tab and Enter or Space); a tap is
 // {part, index}. The component's own response plays first (unless effect:'none'), then respond with {index} and {verdict} filled;
 // picks keeps the parts tapped (one: the last; add: each once; toggle: a second tap takes it out and plays undo). right is read
 // on {gesture, part, index, picked, count, component, values}; until, after each tap, on the same.
 async function tapStep(step,ex,o,ctx,{done,judge,turn}){const{cat,handles,slotEl,spec}=ctx,w=spec.components.find(x=>x.id===ex.component),host=handles.__host?.[ex.component]||slotEl[w.slot],part=ex.part,psel=sel(part),picked=[];let tries=0;
  const judges=k=>(ex[k]||[]).some(a=>a.move==='move:judge'),sounds={correct:judges('respond')||judges('respondRight'),wrong:judges('respond')||judges('respondWrong')}; // a judge in respond (or the verdict's own respond) sounds the verdict itself
  const carries={correct:!!(ex.respond||ex.respondRight),wrong:!!(ex.respond||ex.respondWrong)}; // the board's own respond carries the verdict: the component is not judged
  const parts=()=>[...host.querySelectorAll(psel)].filter(e=>!e.hasAttribute('data-cc-hidden-part'));
  // targets: only these places are armed; a tap on another part of the name does nothing (the piece compared against stays inert)
  const aim=i=>!ex.targets||ex.targets.includes(i);
  // arming makes each part a target (data-cc-target, its kind; a target layer's parts carry their own). On a practice board (data-context practice)
  // arming plays the first-time cue on the targets (D2), a tap paints the parts picked selected, and a wrong tap is judged on the part tapped
  // (judge: Books' corner × and one wiggle, D6); a Learn board's gesture step plays as before
  const kind=targetKind(cat.components.components[w.component],part),prac=!!host.closest('[data-context="practice"]');
  // (practice) a tap on a whole group of things (its until names the groups, any one of them): the boxes round the groups look tappable and
  // take the tap too, as the things in them do (Books' B135, G4 Q620 step 2: plain grey dashed boxes round the marbles)
  const sets=((ex.until||{}).some||[])[0]?.lit,byGroup=prac&&part==='thing'&&Array.isArray(sets)&&sets.length>1&&sets.every(g=>Array.isArray(g)&&g.length>1);
  const boxes=()=>byGroup?[...host.querySelectorAll('[data-cc-part=group]')]:[],inBox=e=>{const g=boxes().find(x=>x===e.target.closest?.('[data-cc-part=group]'));if(!g)return null;const b=g.getBoundingClientRect();
   return parts().find(p=>{const r=p.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return x>b.x&&x<b.right&&y>b.y&&y<b.bottom})||null};
  const arm=()=>boxes().forEach(g=>{if(!g.dataset.ccTarget){g.dataset.ccTarget='zone';g.dataset.ccTargetSet='';g.style.cursor='pointer'}})||parts().forEach((e,i)=>{if(!aim(i))return;if(!e.dataset.ccTarget){e.dataset.ccTarget=kind;e.dataset.ccTargetSet=''}if(e.dataset.ccTap!==undefined)return;const own=e.hasAttribute('role');e.dataset.ccTap=own?'own':'set';if(!own){e.setAttribute('role','button');e.setAttribute('tabindex','0')}if(!e.getAttribute('aria-label'))e.setAttribute('aria-label',e.dataset.ccPart+' '+(i+1));e.style.cursor='pointer';if(getComputedStyle(e).pointerEvents==='none'){e.dataset.ccTapPe='';e.style.pointerEvents='auto'}});   // an armed part takes the pointer as it takes the keys (a cut shape's piece-name is drawn without pointer events)
  const disarm=()=>{host.querySelectorAll('[data-cc-tap]').forEach(e=>{if(e.dataset.ccTap==='set'){e.removeAttribute('role');e.removeAttribute('tabindex')}delete e.dataset.ccTap;e.style.cursor='';if(e.dataset.ccTapPe!==undefined){delete e.dataset.ccTapPe;e.style.pointerEvents=''}});
   host.querySelectorAll('[data-cc-target-set]').forEach(e=>{if(prac&&['correct','wrong','revealed'].includes(e.dataset.state)){delete e.dataset.ccTargetSet;e.dataset.ccTargetJudged='';return}delete e.dataset.ccTarget;delete e.dataset.ccTargetSet})};   // (practice) a judged part stays a target as the step ends, so it keeps the practice paint of its verdict (Books' one verdict paint, 9 Dec 2026); unjudge takes the target off with the mark
  // effect:'none': the component never hears the tap, so its own response (a shade, a pick) does not play
  const block=e=>{const t=e.target.closest?.(psel);if(!t)return;const off=!aim(parts().indexOf(t)),key=e.type==='click'||e.type==='keydown';if(off||ex.effect==='none'&&!key){e.stopImmediatePropagation();if(off&&key)e.preventDefault()}},blocks=['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend',...(ex.targets?['click','keydown']:[])];blocks.forEach(t=>host.addEventListener(t,block,true));
  // the component's own response is the act it raises on the tap (a shade, a pick): own plays it, as any learner step does; none keeps it unheard
  let heard=null;const hear=e=>{if(ex.effect==='none'){e.stopImmediatePropagation();return}heard=e.detail||null};host.addEventListener('cc:act',hear,true);
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  // the tapped part's own data (data-*: on a chart's piece r its row and p its place in the row), numbers as numbers, for right to read as data
  let tapped=null,lastData=null,cue=null;
  try{for(;;){arm();if(prac&&!cue){try{const T=parts().filter((e,i)=>aim(i));if(T.length)cue=cat.C.firstCue(T)}catch(x){cue={stop(){}}}}
   const tap=await new Promise(res=>{const f=e=>{if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;const t=e.target.closest?.(psel)||inBox(e);if(!t||!host.contains(t))return;const i=parts().indexOf(t);if(i<0)return;
     if(ex.effect==='none'){e.stopImmediatePropagation();e.preventDefault()}else if(e.type==='keydown'){e.preventDefault();if(t.dataset.ccTap==='set')queueMicrotask(()=>t.dispatchEvent(new MouseEvent('click',{bubbles:true})))}
     host.removeEventListener('click',f,true);host.removeEventListener('keydown',f,true);tapped=t;res(i)};host.addEventListener('click',f,true);host.addEventListener('keydown',f,true)});
   if(prac)try{cat.C.unjudge(host,{only:'wrong'})}catch(x){}   // (practice) the next try starts again (KIT.64): the wrong mark before leaves as this tap lands
   const data=dataOf(tapped);await frame();const own=heard;heard=null; // the component's own response lands before the board reads its values
   if(own?.interaction&&!['pick','choose','enter'].includes(own.interaction)&&handles[ex.component])await handles[ex.component].interact(own.interaction,own.args||{});
   const had=picked.includes(tap),out=ex.picks==='toggle'&&had;if(ex.picks==='add'&&had)continue;
   if(out)picked.splice(picked.indexOf(tap),1);else if(ex.picks==='add'||ex.picks==='toggle')picked.push(tap);else picked.splice(0,picked.length,tap);
   const h=handles[ex.component],subject=()=>({gesture:ex.gesture,part,index:tap,data,picked:pk(),count:picked.length,component:ex.component,values:h?.getConfig().values,get groups(){return groupsNow(h)}});
   const pk=()=>[...picked].sort((a,b)=>a-b),focused=host.ownerDocument.activeElement&&host.contains(host.ownerDocument.activeElement),refocus=()=>{arm();if(focused)parts()[tap]?.focus({preventScroll:true})};
   if(prac)parts().forEach((e,i)=>{if(!aim(i)||['correct','wrong','revealed'].includes(e.dataset.state))return;const on=picked.includes(i);if(on||e.dataset.state==='selected')cat.C.targetState(e,on?'selected':'default')});
   if(out){for(const a of ex.undo||[])await act(tapFill(a,tap,'correct',pk(),data),ctx);refocus();if(ex.until&&P().test(ex.until,subject())===true)break;continue}
   const right=ex.right!==undefined?P().test(ex.right,subject())===true:ex.index!==undefined?[].concat(ex.index).includes(tap):true,verdict=right?'correct':'wrong';
   for(const a of[...(ex.respond||[]),...((right?ex.respondRight:ex.respondWrong)||[])])await act(tapFill(a,tap,verdict,pk(),data),ctx);refocus();lastData=data;
   if(right){if(ex.until&&P().test(ex.until,subject())!==true)continue;break}
   // the board's respond carries the verdict when it has one; else the component takes it, as on any learner step
   if(!carries.wrong){const t=prac&&parts()[tap];if(t)cat.C.judge(t,'wrong',{sound:false});else judge(ex.component,'wrong')}if(!sounds.wrong)cat.C.sfx.play('wrong');tries++;if(ex.picks==='add'||ex.picks==='toggle')picked.splice(picked.indexOf(tap),1); // a wrong part is let go before afterWrong: its {picked} no longer holds it
   await say(step.afterWrong?.line,step,o,'wrong');for(const a of wrongActs(step,cat))await act(tapFill(a,tap,'wrong',pk(),data),ctx);
   // rung 2, after two wrong tries: the tutor's move (demonstrate, else respond on every right part), and no praise after it
   if(tries>=2&&(ex.demonstrate||ex.index!==undefined)){done();await demonstrate(step,ex,o,ctx,parts);return}
   o.onWait?.({step:step.id,turn,again:true})}
   done();if(prac)cat.C.unjudge(host,{only:'wrong'});if(!carries.correct){if(prac){for(const i of picked){const t=parts()[i];if(t)try{cat.C.judge(t,'correct',{sound:false})}catch(x){}}}else judge(ex.component,'correct')}if(!sounds.correct)cat.C.sfx.play('right');const last=picked[picked.length-1]??0;   // (practice) the parts picked right take the right paint, not the picture (no words on it)
   if(step.afterRight){await say(step.afterRight.line,step,o,'right');for(const a of step.afterRight.do||[])await act(tapFill(a,last,'correct',[...picked].sort((x,y)=>x-y),lastData),ctx)} // {picked} in afterRight: every pick the learner kept, so the board names the learner's own group
  }finally{cue?.stop();disarm();blocks.forEach(t=>host.removeEventListener(t,block,true));host.removeEventListener('cc:act',hear,true)}}
 // the ✓ or × for a component without a correct or wrong state: judged on a clear box laid over its drawing, the mark beside it where the
 // drawing leaves room inside its frame, else in the frame's top right corner. The last verdict's box goes first
 function verdictMark(host,st,C){const svg=host?.querySelector('svg');if(!svg)return;svg.querySelector(':scope > [data-cc-verdict]')?.remove();svg.querySelector(':scope > [data-cc-mark-for="verdict"]')?.remove();
  const b=svg.getBBox(),vb=svg.viewBox?.baseVal,r=C.svgNode('rect',{x:b.x,y:b.y,width:b.width,height:b.height,fill:'none',stroke:'none','pointer-events':'none','data-cc-verdict':'','data-cc-mark':'verdict'});svg.append(r);
  const room=!vb||!vb.width||b.x+b.width+28<=vb.x+vb.width,at=room?[b.x+b.width+16,b.y+b.height/2+8]:[vb.x+vb.width-14,vb.y+24];C.judge(r,st,{sound:false,at,hold:0})}
 // the tutor's move at rung 2 (and what a video shows): demonstrate {line, do} when given, its acts filled for the first right part; else
 // play, on a step that is not a gesture; else, on a gesture step, respond and respondRight on every right part (index), in turn. afterRight
 // is not played: its line praises the learner, who did not do it
 async function demonstrate(step,ex,o,ctx,parts){const g=ex.gesture!==undefined,idx=g&&ex.index!==undefined?[].concat(ex.index):[],at=i=>dataOf(parts?.()[i]);
  if(ex.demonstrate){await say(ex.demonstrate.line,step,o,'demonstrate');for(const a of ex.demonstrate.do||[])await act(g?tapFill(a,idx[0]??0,'correct',idx,at(idx[0]??0)):a,ctx);return}
  if(!g){if(ex.play)await act(ex.play,ctx);return}
  for(const[n,i]of idx.entries())for(const a of[...(ex.respond||[]),...(ex.respondRight||[])])await act(tapFill(a,i,'correct',idx.slice(0,n+1),at(i)),ctx)}
 // a part's own data (data-*: on a chart's piece r its row and p its place in the row), numbers as numbers, for right and {data.k}
 const dataOf=e=>Object.fromEntries(Object.entries(e?.dataset||{}).filter(([k])=>!k.startsWith('cc')).map(([k,v])=>[k,v!==''&&isFinite(v)?+v:v]));
 // a refusal drawn on the board's own surface: what is wrong and what to change
 function refusal(errors){const d=document.createElement('div');d.className='cc-surface';d.dataset.refusal='';d.setAttribute('role','alert');d.style.padding='16px';
  const h=document.createElement('p');h.className='cc-label';h.textContent='This board cannot be drawn: '+errors.length+(errors.length===1?' problem':' problems');d.append(h);
  for(const e of errors.slice(0,6)){const p=document.createElement('p');p.className='cc-body';p.textContent=e.message+'. '+e.fix;d.append(p)}return d}
 const api=Object.freeze({validate,render,catalogue,moves:Object.keys(MOVES),measure,afterWrong:wrongActs});
 global.ContentCanvasBoard=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
