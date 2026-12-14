'use strict';
const {createInterface}=require('node:readline/promises');
const {Writable}=require('node:stream');
const {main}=require('./run.cjs');
const {defaultModel}=require('./openrouter.cjs');
async function test(){
  if(!process.stdin.isTTY)throw Error('请在交互终端中启动。');
  const ui=createInterface({input:process.stdin,output:process.stdout});
  let name,flags,fingerprint;
  try {
    console.log('VisionTree · 独立测试    1 VisionTree 产品构想    2 思维模型推荐该何时更新');
    name=['feedback','recommend'][Number(await ui.question('选择情景 [1]：')||'1')-1];
    if(!name)throw Error('情景编号无效。');
    console.log('1 Kimi K2.6   2 GPT-5.4   3 GPT-5.4 Mini   4 GPT-5.5');
    const model=[defaultModel,'openai/gpt-5.4','openai/gpt-5.4-mini','openai/gpt-5.5'][Number(await ui.question('选择模型 [1]：')||'1')-1];
    if(!model) throw Error('无效模型。');
    process.env.VT_MODEL=model;
    flags=['--compact'];
    fingerprint=await main(['preview',name,...flags]);
    console.log('请核对上方请求预览。继续将把所选材料发送给 OpenRouter 和模型提供商，计费一次请求。');
    console.log('包含分析方法和按轮压缩的用户、助手消息。不含原始日志、人工标注或最后的助手答案。');
    if((await ui.question('确认发送请输入 SEND，其他输入退出：')).trim()!=='SEND'){
      console.log('已取消。没有发送请求。');return;
    }
  }finally{ui.close()}
  if(!process.env.OPENROUTER_API_KEY){
    process.stdout.write('OpenRouter API Key（输入不显示，仅本进程）：');
    const mute=new Writable({write(chunk,encoding,cb){cb()}});
    const secret=createInterface({input:process.stdin,output:mute,terminal:true,historySize:0});
    try{process.env.OPENROUTER_API_KEY=(await secret.question('')).trim()}
    finally{secret.close();console.log()}
  }
  try{
    await main(['live',name,...flags],fingerprint);
  }finally{delete process.env.OPENROUTER_API_KEY}
}
test().catch(e=>{console.error(e.name==='AssertionError'?'模型输出未通过结构或引用检查，已停止。':e.message);process.exitCode=1})
  .finally(()=>{process.stdin.pause();process.stdin.unref?.()});
