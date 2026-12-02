let promptRequest;
const loadPrompt=()=>promptRequest??=(async()=>{
  try{
    const response=await fetch(new URL('./storyboard-ai-prompt.json',import.meta.url),{cache:'no-cache'});
    if(!response.ok)throw Error('The AI instructions could not load.');
    const prompt=await response.text();
    const instructions=JSON.parse(prompt);
    if(instructions.output?.format!=='json'||!instructions.reference?.format||!instructions.storyBrief?.['MY STORY BRIEF'])throw Error('The AI instructions JSON file is unavailable.');
    return prompt;
  }catch(error){promptRequest=undefined;throw error;}
})();

/** One copy implementation shared by the guides and the editor's upload dialog. */
export function installStoryboardAICopy(root=document){
  for(const button of root.querySelectorAll('[data-copy-storyboard-ai]')){
    if(button.dataset.copyBound)continue;button.dataset.copyBound='true';
    const panel=button.closest('[data-storyboard-ai]'),status=panel.querySelector('[data-storyboard-ai-status]'),manual=panel.querySelector('[data-storyboard-ai-manual]');
    const original=button.textContent;
    button.addEventListener('click',async()=>{
      button.disabled=true;button.textContent='Preparing AI instructions…';status.textContent='';manual.hidden=true;
      try{
        const prompt=await loadPrompt();let copied=false;
        try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(prompt);copied=true;}}catch{}
        if(!copied){
          manual.value=prompt;manual.hidden=false;manual.focus();manual.select();
          try{copied=document.execCommand('copy');}catch{}
          if(copied){manual.hidden=true;button.focus();}
        }
        status.textContent=copied?'Copied the complete AI instructions. Fill in MY STORY BRIEF and ask for a downloadable storyboard.json file; use a json code block if the AI cannot attach files.':'Automatic copy is unavailable. The JSON instructions are selected below; press Ctrl+C (Cmd+C on Mac), or download the JSON file.';
      }catch(error){status.textContent=error.message+' Use Download AI instructions to save the file.';}
      finally{button.disabled=false;button.textContent=original;}
    });
  }
}
if(typeof document!=='undefined')installStoryboardAICopy();
