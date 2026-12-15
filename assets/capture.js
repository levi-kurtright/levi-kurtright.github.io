// Average input frames into a mono PCM16 stream, independent of the hardware sample rate.
class Capture extends AudioWorkletProcessor {
 constructor(){
  super();this.block=new Int16Array(1024);this.i=0;this.phase=0;this.sum=0;this.n=0;
 }
 process(inputs){
  const samples=inputs[0]?.[0];
  if(samples)for(const value of samples){
   this.sum+=value;this.n++;this.phase+=16000;
   if(this.phase>=sampleRate){
    this.block[this.i++]=Math.round(Math.min(1,Math.max(-1,this.sum/this.n))*32767);
    this.n=this.sum=0;this.phase-=sampleRate;
    if(this.i===this.block.length){this.port.postMessage(this.block);this.i=0}
   }
  }
  return true
 }
}
registerProcessor('sample-input',Capture);
