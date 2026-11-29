import { useMemo, useState, type FormEvent } from 'react'
import { Apple, CalendarDays, Check, LoaderCircle, Search, Trash2, Utensils } from 'lucide-react'
import type { FoodEntry } from './lib'
import { supabase } from './lib'

type FoodDraft = Omit<FoodEntry, 'id' | 'userId'>
type FoodMatch = { fdcId:number; name:string; dataType:string; calories:number; protein:number; carbs:number; fat:number }
type DraftFood = { id:string; query:string; grams:number; matches:FoodMatch[]; selectedId:string }

function localDateValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseFoodText(text:string):{items:{query:string;grams:number}[];error:string} {
  const parts=text.trim().replace(/^(?:i\s+ate|i\s+had|ate|had)\s+/i,'').split(/[,;\n]+|\s+and\s+(?=\d+(?:[.,]\d+)?\s*(?:g|grams?)\b)/i).map(part=>part.trim()).filter(Boolean)
  if(!parts.length)return {items:[],error:'Type what you ate and its weight in grams.'}
  if(parts.length>6)return {items:[],error:'Add up to 6 foods at a time.'}
  const items:{query:string;grams:number}[]=[]
  for(const part of parts){
    const prefix=part.match(/^(\d+(?:[.,]\d+)?)\s*(?:g|grams?)\s+(?:of\s+)?(.+)$/i)
    const suffix=part.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(?:g|grams?)$/i)
    const match=prefix||suffix
    if(!match)return {items:[],error:`Couldn’t read “${part}”. Use a format like “200g chicken breast”.`}
    const grams=Number((prefix?match[1]:match[2]).replace(',','.'))
    const query=(prefix?match[2]:match[1]).trim()
    if(!query||!Number.isFinite(grams)||grams<=0)return {items:[],error:`Check the food name and gram amount in “${part}”.`}
    items.push({query,grams})
  }
  return {items,error:''}
}

function round1(value:number){return Math.round(value*10)/10}
function nutritionFor(food:FoodMatch,grams:number){const factor=grams/100;return {calories:round1(food.calories*factor),protein:round1(food.protein*factor),carbs:round1(food.carbs*factor),fat:round1(food.fat*factor)}}

export function NutritionPage({ entries, userId, onAdd, onDelete }: {
  entries: FoodEntry[]
  userId: string
  onAdd: (entry: FoodDraft) => void
  onDelete: (id: string) => void
}) {
  const [date, setDate] = useState(localDateValue())
  const [text, setText] = useState('')
  const [drafts, setDrafts] = useState<DraftFood[]>([])
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const dayEntries = useMemo(() => entries.filter(entry => entry.userId === userId && entry.date === date), [entries, userId, date])
  const totals = dayEntries.reduce((sum, entry) => ({ calories:sum.calories+entry.calories, protein:sum.protein+entry.protein, carbs:sum.carbs+entry.carbs, fat:sum.fat+entry.fat }), { calories:0, protein:0, carbs:0, fat:0 })
  const previewTotals = drafts.reduce((sum,item)=>{const food=item.matches.find(match=>String(match.fdcId)===item.selectedId);if(!food)return sum;const values=nutritionFor(food,item.grams);return {calories:sum.calories+values.calories,protein:sum.protein+values.protein,carbs:sum.carbs+values.carbs,fat:sum.fat+values.fat}},{calories:0,protein:0,carbs:0,fat:0})

  const searchFoods = async(event:FormEvent) => {
    event.preventDefault();setError('');setSavedMessage('')
    const parsed=parseFoodText(text)
    if(parsed.error){setError(parsed.error);return}
    const client=supabase
    if(!client){setError('Nutrition lookup needs your Supabase account connected.');return}
    setSearching(true);setDrafts([])
    try{
      const results=await Promise.all(parsed.items.map(async item=>{
        const {data,error:invokeError}=await client.functions.invoke('nutrition-lookup',{body:{query:item.query}})
        if(invokeError)throw invokeError
        return {...item,id:crypto.randomUUID(),matches:(Array.isArray(data?.foods)?data.foods:[]) as FoodMatch[],selectedId:''}
      }))
      setDrafts(results)
      if(results.every(item=>item.matches.length===0))setError('No matches found. Try a more specific food name, such as “cooked white rice”.')
    }catch(err){setError(err instanceof Error?err.message:'Could not look up food. Try again.')}
    finally{setSearching(false)}
  }

  const logFoods=()=>{
    if(!drafts.length||drafts.some(item=>!item.selectedId))return
    for(const item of drafts){
      const match=item.matches.find(food=>String(food.fdcId)===item.selectedId)
      if(!match)continue
      const nutrition=nutritionFor(match,item.grams)
      onAdd({date,name:match.name,grams:item.grams,sourceId:match.fdcId,...nutrition})
    }
    setDrafts([]);setText('');setError('');setSavedMessage('Foods added to your log.')
  }

  return <>
    <div className="page-title-row nutrition-title-row">
      <div><div className="eyebrow">FOOD AND NUTRITION</div><h1>Food log</h1><p className="muted">Tell us what you ate. We’ll estimate the nutrition.</p></div>
      <label className="nutrition-date"><CalendarDays size={16}/><span>Day</span><input aria-label="Choose day" type="date" value={date} onChange={event=>setDate(event.target.value)}/></label>
    </div>

    <section className="nutrition-summary-grid" aria-label="Daily nutrition totals">
      <article className="nutrition-total calories-total"><span>Calories</span><b>{Math.round(totals.calories).toLocaleString()} <small>kcal</small></b></article>
      <article className="nutrition-total protein-total"><span>Protein</span><b>{round1(totals.protein).toLocaleString()} <small>g</small></b></article>
      <article className="nutrition-total carbs-total"><span>Carbs</span><b>{round1(totals.carbs).toLocaleString()} <small>g</small></b></article>
      <article className="nutrition-total fat-total"><span>Fat</span><b>{round1(totals.fat).toLocaleString()} <small>g</small></b></article>
    </section>

    <section className="panel food-entry-panel">
      <div className="panel-head"><div><div className="eyebrow">QUICK ADD</div><h3>What did you eat?</h3></div><span className="round-icon"><Apple size={17}/></span></div>
      <form className="food-quick-form" onSubmit={searchFoods}>
        <textarea aria-label="Foods and amounts" placeholder={'For example: 200g cooked chicken breast, 150g cooked rice\nOr: 120g banana and 30g almonds'} value={text} onChange={event=>setText(event.target.value)} rows={3}/>
        <div className="food-quick-actions"><span>Use grams. Add up to 6 foods, separated by commas or “and”.</span><button className="btn primary" type="submit" disabled={searching||!text.trim()}>{searching?<><LoaderCircle size={15} className="spin"/> Looking up…</>:<><Search size={15}/> Find nutrition</>}</button></div>
      </form>
      {error&&<p className="food-lookup-error" role="alert">{error}</p>}
      {savedMessage&&<p className="food-lookup-success" role="status"><Check size={14}/>{savedMessage}</p>}
      <p className="food-form-hint">Nutrition matches come from USDA FoodData Central. Review each match before it’s added.</p>
    </section>

    {drafts.length>0&&<section className="panel food-review-panel"><div className="panel-head"><div><div className="eyebrow">CHECK YOUR MATCHES</div><h3>Review before adding</h3></div><span className="food-review-count">{drafts.length} {drafts.length===1?'food':'foods'}</span></div><div className="food-review-list">{drafts.map(item=>{const match=item.matches.find(food=>String(food.fdcId)===item.selectedId);const values=match?nutritionFor(match,item.grams):null;return <article className="food-review-row" key={item.id}><div className="food-review-name"><b>{item.query}</b><span>{item.grams} g</span></div>{item.matches.length?<select aria-label={`Match for ${item.query}`} value={item.selectedId} onChange={event=>setDrafts(current=>current.map(row=>row.id===item.id?{...row,selectedId:event.target.value}:row))}><option value="">Choose the matching food</option>{item.matches.map(food=><option key={food.fdcId} value={food.fdcId}>{food.name} · {food.dataType}</option>)}</select>:<div className="food-no-match">No USDA match found. Try a more specific name.</div>}{values&&<div className="food-match-nutrition"><span>{Math.round(values.calories)} kcal</span><span>{values.protein}g protein</span><span>{values.carbs}g carbs</span><span>{values.fat}g fat</span></div>}</article>})}</div><div className="food-review-footer"><span>Selected total: {Math.round(previewTotals.calories)} kcal · {round1(previewTotals.protein)}g protein</span><button className="btn primary" disabled={drafts.some(item=>!item.selectedId)} onClick={logFoods}><Check size={15}/> Add to food log</button></div></section>}

    <section className="food-log-section">
      <div className="section-row food-log-heading"><div><div className="eyebrow">{date===localDateValue()?'TODAY':'SELECTED DAY'}</div><h2>Food and meals</h2></div><span>{dayEntries.length} {dayEntries.length===1?'entry':'entries'}</span></div>
      {dayEntries.length===0?<div className="panel food-empty"><span><Utensils size={19}/></span><b>Nothing logged for this day</b><p>Look up a food above to add its nutrition.</p></div>:<div className="food-entry-list">{dayEntries.map(entry=><article className="food-entry-row" key={entry.id}><span className="food-entry-icon"><Apple size={17}/></span><div className="food-entry-details"><b>{entry.name}</b><span>{entry.grams?`${entry.grams} g · `:''}{Math.round(entry.calories)} kcal <i>·</i> {round1(entry.protein)}g protein <i>·</i> {round1(entry.carbs)}g carbs <i>·</i> {round1(entry.fat)}g fat</span></div><button className="food-delete-button" aria-label={`Remove ${entry.name}`} title="Remove food" onClick={()=>onDelete(entry.id)}><Trash2 size={16}/></button></article>)}</div>}
    </section>
  </>
}
