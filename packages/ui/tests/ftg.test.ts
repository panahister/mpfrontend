import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GlobalRegistrator} from '@happy-dom/global-registrator';

// A DOM for keyboard and focus behaviour; React is loaded after it exists.
GlobalRegistrator.register({url:'http://localhost/'});
(globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
const {act,createElement,useState}=await import('react');
const {createRoot}=await import('react-dom/client');
const kit=await import('../src/ftg.js');

async function mount(element:ReturnType<typeof createElement>,direction:'ltr'|'rtl'='ltr'){
  const host=document.createElement('div');host.setAttribute('dir',direction);document.body.append(host);
  const root=createRoot(host);
  await act(async()=>{root.render(element);});
  return {host,unmount:async()=>{await act(async()=>{root.unmount();});host.remove();}};
}
const key=async(name:string)=>{
  await act(async()=>{(document.activeElement??document.body).dispatchEvent(new KeyboardEvent('keydown',{key:name,bubbles:true,cancelable:true}));});
};
const click=async(element:Element)=>{await act(async()=>{(element as HTMLElement).click();});};

const CONTRACT=['Input','Textarea','Button','Label','Switch','Select','SelectTrigger','SelectValue','SelectContent','SelectItem',
  'RadioGroup','RadioGroupItem','Tabs','TabsList','TabsTrigger','TabsContent',
  'Table','TableHeader','TableBody','TableRow','TableHead','TableCell','Checkbox',
  'DropdownMenu','DropdownMenuTrigger','DropdownMenuContent','DropdownMenuItem','DropdownMenuCheckboxItem','DropdownMenuLabel','DropdownMenuSeparator',
  'Badge','Skeleton','Dialog','DialogContent','DialogHeader','DialogTitle','DialogDescription','DialogFooter'];

test('the kit exports every primitive of the ftg UI contract and nothing else',()=>{
  assert.deepEqual(Object.keys(kit).sort(),[...CONTRACT].sort());
});

test('a select draws its items as native options and reports the chosen value',async()=>{
  const chosen:string[]=[];
  const {host,unmount}=await mount(createElement(kit.Select,{value:'b',onValueChange:(value:string)=>chosen.push(value)},
    createElement(kit.SelectTrigger,{id:'country'},createElement(kit.SelectValue,{placeholder:'Pick one'})),
    createElement(kit.SelectContent,null,createElement(kit.SelectItem,{value:'a'},'Alpha'),createElement(kit.SelectItem,{value:'b',disabled:true},'Beta'))));
  const select=host.querySelector('select')!;
  assert.deepEqual([...select.options].map(option=>[option.value,option.textContent,option.disabled]),[['','Pick one',false],['a','Alpha',false],['b','Beta',true]]);
  assert.equal(select.value,'b');
  await act(async()=>{select.value='a';select.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.deepEqual(chosen,['a']);
  await unmount();
});

test('a switch is a button with the switch role that flips its state',async()=>{
  const changes:boolean[]=[];
  const {host,unmount}=await mount(createElement(kit.Switch,{checked:false,'aria-label':'Active',onCheckedChange:(value:boolean)=>changes.push(value)}));
  const control=host.querySelector('[role="switch"]')!;
  assert.equal(control.getAttribute('aria-checked'),'false');
  await click(control);
  assert.deepEqual(changes,[true]);
  await unmount();
});

for(const direction of ['ltr','rtl'] as const){
  test('tabs move with the arrow keys in the reading direction ('+direction+')',async()=>{
    function Fixture(){
      const [value,setValue]=useState('one');
      return createElement(kit.Tabs,{value,onValueChange:setValue},
        createElement(kit.TabsList,null,createElement(kit.TabsTrigger,{value:'one'},'One'),createElement(kit.TabsTrigger,{value:'two'},'Two')),
        createElement(kit.TabsContent,{value:'one'},'First'),createElement(kit.TabsContent,{value:'two'},'Second'));
    }
    const {host,unmount}=await mount(createElement(Fixture),direction);
    const tabs=[...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    assert.equal(tabs[0]!.getAttribute('aria-selected'),'true');
    tabs[0]!.focus();
    await key(direction==='rtl'?'ArrowLeft':'ArrowRight');
    assert.equal(document.activeElement,tabs[1]);
    assert.equal(host.querySelector('[role="tabpanel"]')!.textContent,'Second');
    assert.equal(host.querySelector('[role="tabpanel"]')!.getAttribute('aria-labelledby'),tabs[1]!.id);
    await unmount();
  });
}

test('a menu opens from its trigger, closes on Escape and returns focus, and selecting an item closes it',async()=>{
  const selected:string[]=[];
  const {host,unmount}=await mount(createElement(kit.DropdownMenu,null,
    createElement(kit.DropdownMenuTrigger,{asChild:true},createElement('button',{type:'button',id:'trigger'},'Actions')),
    createElement(kit.DropdownMenuContent,{align:'end'},
      createElement(kit.DropdownMenuLabel,null,'Row'),
      createElement(kit.DropdownMenuItem,{onSelect:()=>selected.push('edit')},'Edit'),
      createElement(kit.DropdownMenuSeparator,{}),
      createElement(kit.DropdownMenuItem,{variant:'destructive',onSelect:()=>selected.push('delete')},'Delete'))));
  const trigger=host.querySelector<HTMLButtonElement>('#trigger')!;
  assert.equal(host.querySelector('[role="menu"]'),null);
  await click(trigger);
  assert.equal(trigger.getAttribute('aria-expanded'),'true');
  const items=[...host.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  assert.equal(document.activeElement,items[0]);
  await key('ArrowDown');
  assert.equal(document.activeElement,items[1]);
  await key('Escape');
  assert.equal(host.querySelector('[role="menu"]'),null);
  assert.equal(document.activeElement,trigger);
  await click(trigger);
  await click(host.querySelector('[role="menuitem"]')!);
  assert.deepEqual(selected,['edit']);
  assert.equal(host.querySelector('[role="menu"]'),null);
  await unmount();
});

test('an indeterminate checkbox says so',async()=>{
  const {host,unmount}=await mount(createElement(kit.Checkbox,{checked:'indeterminate','aria-label':'All rows'}));
  const box=host.querySelector('input')!;
  assert.equal(box.indeterminate,true);
  assert.equal(box.getAttribute('aria-checked'),'mixed');
  await unmount();
});

test('a dialog is named by its title and description and asks to close on cancel',async()=>{
  const changes:boolean[]=[];
  const {host,unmount}=await mount(createElement(kit.Dialog,{open:true,onOpenChange:(open:boolean)=>changes.push(open)},
    createElement(kit.DialogContent,null,createElement(kit.DialogHeader,null,createElement(kit.DialogTitle,null,'Delete row'),createElement(kit.DialogDescription,null,'It cannot be undone.')),
      createElement(kit.DialogFooter,null,createElement(kit.Button,{variant:'destructive'},'Delete')))));
  const dialog=host.querySelector('dialog')!;
  assert.equal(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent,'Delete row');
  assert.equal(document.getElementById(dialog.getAttribute('aria-describedby')!)!.textContent,'It cannot be undone.');
  assert.equal(host.querySelector('button')!.getAttribute('data-tone'),'danger');
  await act(async()=>{dialog.dispatchEvent(new Event('cancel',{cancelable:true}));});
  assert.deepEqual(changes,[false]);
  await unmount();
});
