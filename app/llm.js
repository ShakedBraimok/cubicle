// Talking to the user's chosen LLM straight from the browser, with the user's own key.
// No server: each request goes from this page directly to the provider.
(function () {
  const OA = (window.OA = window.OA || {});

  async function readError(res) {
    let msg = res.status + ' ' + res.statusText;
    try { const j = await res.json(); msg = j.error?.message || j.message || msg; } catch (e) { /* not JSON */ }
    return new Error(msg);
  }

  OA.PROVIDERS = {
    anthropic: {
      label: 'Claude',
      model: 'claude-opus-5-5',
      keyHint: 'sk-ant-…',
      async call(key, model, system, messages) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': key,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({ model, max_tokens: 16000, output_config: { effort: 'low' }, system, messages }),
        });
        if (!res.ok) throw await readError(res);
        const j = await res.json();
        if (j.stop_reason === 'refusal') throw new Error('The model declined this request.');
        return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
      },
    },
    gemini: {
      label: 'Gemini',
      model: 'gemini-2.5-flash',
      keyHint: 'AIza…',
      async call(key, model, system, messages) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
            generationConfig: { responseMimeType: 'application/json' },
          }),
        });
        if (!res.ok) throw await readError(res);
        const j = await res.json();
        return j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      },
    },
    openrouter: {
      label: 'ChatGPT (via OpenRouter)',
      model: 'openai/gpt-5',
      keyHint: 'sk-or-…',
      async call(key, model, system, messages) {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
          body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, ...messages] }),
        });
        if (!res.ok) throw await readError(res);
        const j = await res.json();
        return j.choices?.[0]?.message?.content || '';
      },
    },
  };

  // What the model is told. It answers with JSON: a short reply plus actions the app applies.
  OA.systemPrompt = function (state) {
    const office = {
      rooms: state.rooms.map((r) => ({ id: r.id, name: r.name, color: r.color, theme: r.theme, items: r.items || [] })),
      bots: state.bots.map((b) => ({ id: b.id, name: b.name, room: b.room, status: b.status, link: b.link, note: b.note, look: b.look, ...(b.session ? { autoStatus: true, tokensThisMonth: (b.usage && b.usage[OA.monthOf(Date.now())]) || 0 } : {}) })),
      botTypes: state.types,
    };
    return `You edit Cubicle, a game-like office where each AI conversation is a character in a project room.
Reply ONLY with JSON: {"reply": "<short answer in the user's language>", "actions": [ ... ]}.
Actions (use only these):
- {"type":"add_bot","name","room","status","link","note","look"}
- {"type":"update_bot","id","changes":{name?,room?,status?,link?,note?,look?}}
- {"type":"remove_bot","id"}
- {"type":"add_room","name","color","theme"}
- {"type":"update_room","id","changes":{name?,color?,theme?}}
- {"type":"remove_room","id","move_to"}  (move_to is optional: a room id or name for its bots; without it the bots are deleted with the room)
- {"type":"add_item","room","item","count"}  (put things in a room; count is optional, 1 to 7)
- {"type":"remove_item","room","item"}  (item "all" empties the room)
- {"type":"update_type","name","changes":{color?,emblem?:{type,color}}}  (style shared by every bot of one kind, e.g. ChatGPT, Claude, Gemini)
status is one of: wait (waiting for the user), work (in progress), sched (scheduled), done. Bots with autoStatus get their status from their session on this computer: never change it; if asked, say it updates by itself.
theme is one of: factory, class, studio, lounge.
item is one of: ${Object.keys(OA.ITEMS || {}).join(', ')}. A room has room for 7 floor things and 2 wall things (whiteboard, poster, clock); if asked for something not on the list, pick the closest one and say so.
look = {"shape": blob|box|tall|round, "color": "#hex", "eyes": dot|happy|wide|visor, "acc": none|headphones|cap|glasses|bow|antenna|crown, "accColor": "#hex"}; any field may be left out. A bot's kind comes from its link; leave look.color out to use its kind's color.
emblem.type is one of: none, burst, spark, ring, hex, slash, dot.
room in add_bot is a room id or a room name. Pick a short, clear name from the link or the user's words when none is given.
If the request is unclear, ask in "reply" and send no actions.
Current office: ${JSON.stringify(office)}`;
  };

  OA.parseReply = function (text) {
    const m = String(text).match(/\{[\s\S]*\}/);
    if (!m) return { reply: text, actions: [] };
    try { const j = JSON.parse(m[0]); return { reply: j.reply || '', actions: Array.isArray(j.actions) ? j.actions : [] }; }
    catch (e) { return { reply: text, actions: [] }; }
  };
})();
