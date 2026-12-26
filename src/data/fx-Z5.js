/* fx data batch Z5. Field table: SOURCE-NOTES.md, "fx schema". Registry GX.sub[subclass], GX.species[species].
   Circle of Mortality, Grave Domain (RHW, level 3) and Grave Domain (2014, XGtE, level 1): Spare the Dying as a Bonus Action. The 2014 version also gives it a range of 30 feet.
   Feral Pounce, Lupin (RHW): every Unarmed Strike deals Slashing damage instead of Bludgeoning, so the one row changes and there is no second row. */
DataEnv.slot.GX=DataEnv.slot.GX||{};GX.sub=GX.sub||{};GX.species=GX.species||{};
(function(){
 function add(reg,n,e){reg[n]=(reg[n]||[]).concat(e)}
 add(GX.sub,"Grave Domain",[{l:3,n:"Circle of Mortality",spCast:{"Spare the Dying":{ct:"Bonus Action"}}}]);
 add(GX.sub,"Grave Domain (2014)",[{l:1,n:"Circle of Mortality",spCast:{"Spare the Dying":{ct:"Bonus Action",r:"30 ft"}}}]);
 add(GX.species,"Lupin",[{l:1,n:"Feral Pounce",dieReplace:{when:"unarmed",t:"Slashing",note:"Feral Pounce: once per turn, a hit as part of the Attack action can deal damage and also Shove."}}]);
})();
