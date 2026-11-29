const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function nutrient(food: any, ids: number[], numbers: string[], name: RegExp, unit?: string) {
  const items = Array.isArray(food.foodNutrients) ? food.foodNutrients : []
  const found = items.find((item: any) =>
    ids.includes(Number(item.nutrientId)) || numbers.includes(String(item.nutrientNumber)) ||
    (name.test(String(item.nutrientName || item.name || '')) && (!unit || String(item.unitName || item.unit || '').toLowerCase() === unit))
  )
  const value = Number(found?.value ?? found?.amount ?? 0)
  return Number.isFinite(value) ? value : 0
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return Response.json({ error: 'Use POST to search foods.' }, { status: 405, headers: corsHeaders })

  const apiKey = Deno.env.get('USDA_FDC_API_KEY')
  if (!apiKey) return Response.json({ error: 'Food lookup is not configured yet.' }, { status: 503, headers: corsHeaders })

  try {
    const body = await request.json()
    const query = String(body?.query || '').trim().slice(0, 100)
    if (query.length < 2) return Response.json({ error: 'Enter a food name to search.' }, { status: 400, headers: corsHeaders })

    const response = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, pageSize: 8, dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)'] }),
    })
    if (!response.ok) return Response.json({ error: 'The free food database could not be reached. Try again shortly.' }, { status: 502, headers: corsHeaders })

    const result = await response.json()
    const foods = (Array.isArray(result.foods) ? result.foods : []).map((food: any) => ({
      fdcId: Number(food.fdcId),
      name: String(food.description || query),
      dataType: String(food.dataType || ''),
      calories: nutrient(food, [1008], ['208'], /^energy$/i, 'kcal'),
      protein: nutrient(food, [1003], ['203'], /^protein$/i),
      carbs: nutrient(food, [1005], ['205'], /carbohydrate, by difference/i),
      fat: nutrient(food, [1004], ['204'], /total lipid \(fat\)/i),
    })).filter((food: any) => Number.isInteger(food.fdcId))

    return Response.json({ foods }, { headers: { ...corsHeaders, 'Cache-Control': 'public, max-age=300' } })
  } catch {
    return Response.json({ error: 'Could not search the food database. Check your connection and try again.' }, { status: 400, headers: corsHeaders })
  }
})
