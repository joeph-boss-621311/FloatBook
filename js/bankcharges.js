/* bankcharges.js — what the BANK/provider deducts from the agent per transaction.
   cost_config shape per machine:
   { withdrawal:{pct,cap,flat}, deposit:{...}, transfer:{...}, airtime:{...}, bills:{...} }
   cost = flat + min(amount*pct/100, cap>0?cap:∞)
   Defaults below are starting points from public charge tables — EDIT per machine,
   because real rates vary by tier and change over time. */
var BANK_DEFAULTS = {
  opay:      {withdrawal:{pct:0.5,cap:100,flat:0}, deposit:{pct:0,cap:0,flat:15}, transfer:{pct:0,cap:0,flat:30}, airtime:{pct:0,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}},
  moniepoint:{withdrawal:{pct:0.5,cap:100,flat:0}, deposit:{pct:0,cap:0,flat:20}, transfer:{pct:0,cap:0,flat:20}, airtime:{pct:2,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}},
  palmpay:   {withdrawal:{pct:0.5,cap:100,flat:0}, deposit:{pct:0,cap:0,flat:10}, transfer:{pct:0,cap:0,flat:10}, airtime:{pct:0,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}},
  paga:      {withdrawal:{pct:0.5,cap:100,flat:0}, deposit:{pct:0,cap:0,flat:20}, transfer:{pct:0,cap:0,flat:20}, airtime:{pct:0,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}},
  baxi:      {withdrawal:{pct:0.5,cap:100,flat:0}, deposit:{pct:0,cap:0,flat:20}, transfer:{pct:0,cap:0,flat:20}, airtime:{pct:0,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}},
  other:     {withdrawal:{pct:0,cap:0,flat:0}, deposit:{pct:0,cap:0,flat:0}, transfer:{pct:0,cap:0,flat:0}, airtime:{pct:0,cap:0,flat:0}, bills:{pct:0,cap:0,flat:0}}
};
function bankDefault(provider){ return JSON.parse(JSON.stringify(BANK_DEFAULTS[provider]||BANK_DEFAULTS.other)); }
function bankConfig(machine){
  var c = machine && machine.cost_config;
  if(c && typeof c==='object' && Object.keys(c).length) return c;
  return bankDefault(machine && machine.provider);
}
function bankCost(config, type, amount){
  amount=Number(amount)||0;
  var r = config && config[type]; if(!r) return 0;
  var pct=Number(r.pct)||0, capv=Number(r.cap)||0, flat=Number(r.flat)||0;
  var v = amount*pct/100;
  if(capv>0 && v>capv) v=capv;
  v += flat;
  return Math.round(v*100)/100;
}
window.BANK_DEFAULTS=BANK_DEFAULTS;
window.bankDefault=bankDefault;
window.bankConfig=bankConfig;
window.bankCost=bankCost;
