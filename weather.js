(function(root){
  'use strict'
  const places=[
    {id:'ab-52',name:'Calgary',zone:'America/Edmonton'},
    {id:'ab-49',name:'Banff',zone:'America/Edmonton'},
    {id:'bc-74',name:'Vancouver',zone:'America/Vancouver'},
    {id:'on-143',name:'Toronto',zone:'America/Toronto'}
  ]
  // Values in City Page Weather come from localized objects.
  const en=x=>x==null?null:typeof x==='object'?x.en??en(x.value):x;
  const num=x=>{let v=en(x);return v==null||typeof v==='boolean'||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v)}
  const validTime=x=>typeof en(x)==='string'&&Number.isFinite(Date.parse(en(x)))?en(x):null
  const text=x=>typeof en(x)==='string'?en(x):''
  const fmt=(ts,zone)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,hour:'numeric',minute:'2-digit'}).format(new Date(ts))
  const kind=s=>{
    s=(s||'').toLowerCase()
    if(/freezing|ice pellet|sleet/.test(s))return 'ice'
    if(/thunder/.test(s))return 'storm'
    if(/snow|flurr|blizzard/.test(s))return 'snow'
    if(/rain|drizzle|shower/.test(s))return 'rain'
    if(/fog|mist|haze/.test(s))return 'fog'
    if(/cloud|overcast/.test(s))return 'cloud'
    if(/clear|sunny/.test(s))return 'clear'
    return 'unknown'
  }
  function outfit(row){
    const t=row.feels??row.temp;
    const wet=['rain','storm','ice'].includes(row.kind)
    if(t==null)return {name:'Check conditions',tip:'Temperature is unavailable. Check the official forecast.',coat:null}
    if(t<=-15)return {name:'Insulated layers',tip:'Insulated coat, warm layers, hat and gloves. Check official cold-weather guidance.',coat:1}
    if(t<=0)return {name:'Warm winter layers',tip:'Warm coat and layers; add weather-resistant footwear when wet or snowy.',coat:0}
    if(wet)return {name:'Water-resistant layers',tip:'Water-resistant outer layer and footwear; add layers as needed.',coat:1}
    if(t<=12)return {name:'Light layers',tip:'Jacket or sweater; adjust for wind and your comfort.',coat:2}
    if(t<=20)return {name:'Light jacket',tip:'Light layer, especially for breezy conditions.',coat:3}
    return {name:'Light clothing',tip:'Breathable clothes; check UV and sun protection.',coat:4}
  }
  function normalize(feature,place,now=Date.now()){
    const p=feature?.properties
    if(!p||p.identifier!==place.id||text(p.name)!==place.name)throw Error('Unexpected weather location')
    const c=p.currentConditions
    const obs=validTime(c?.timestamp),issued=validTime(p.forecastGroup?.timestamp)
    if(!obs||!issued)throw Error('Missing observation or forecast time')
    const currentAge=now-Date.parse(obs),forecastAge=now-Date.parse(issued)
    if(currentAge< -300000||forecastAge< -300000)throw Error('Future observation or forecast time')
    const stale=currentAge>2*3600000||forecastAge>24*3600000
    const make=(o,isNow)=>{
      const condition=text(o.condition)||'Condition unavailable'
      return {label:isNow?'Now':fmt(o.timestamp,place.zone),temp:num(o.temperature),feels:num(o.windChill)??num(o.humidex),condition,kind:kind(condition),
        time:isNow?obs:o.timestamp,wind:num(o.wind?.speed),pop:isNow?null:num(o.lop)}
    }
    const current=make(c,true);
    const next=(Array.isArray(p.hourlyForecastGroup?.hourlyForecasts)?p.hourlyForecastGroup.hourlyForecasts:[])
      .filter(o=>validTime(o.timestamp)&&Date.parse(o.timestamp)>now&&num(o.temperature)!=null)
      .sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp)).slice(0,23).map(o=>make(o,false))
    if(current.temp==null&&!next.length)throw Error('No usable temperature data')
    const days=(Array.isArray(p.forecastGroup?.forecasts)?p.forecastGroup.forecasts:[]).slice(0,14).map(f=>({
      name:text(f.period?.textForecastName)||text(f.period?.value),
      summary:text(f.textSummary),
      temp:num(f.temperatures?.temperature?.[0]),
      kind:kind(text(f.abbreviatedForecast?.textSummary))
    })).filter(f=>f.name&&f.summary)
    return {place:place.name,placeId:place.id,zone:place.zone,obs,issued,stale,
      source:'Environment and Climate Change Canada',station:text(c.station?.value)||null,rows:[current,...next],days}
  }
  const endpoint=id=>{
    if(!places.some(p=>p.id===id))throw Error('Unsupported place')
    return 'https://api.weather.gc.ca/collections/citypageweather-realtime/items/'+id+'?f=json'
  }
  root.MoriWeather={places,normalize,outfit,kind,fmt,endpoint}
  if(typeof module==='object')module.exports=root.MoriWeather
})(typeof globalThis!=='undefined'?globalThis:this)
