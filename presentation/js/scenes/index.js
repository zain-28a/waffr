/* The thirteen scenes, in order (ids match content.scenes). Each scene is
   its own module; one that fails to load is replaced by a plain title
   scene so the rest of the deck still runs. */
const ids = ['opening', 'project', 'journey', 'achievements', 'vision', 'app', 'features', 'identity', 'architecture', 'timeline', 'next', 'kpis', 'closing'];

const fallback = (id, err) => {
    console.error(`[waffr] scene "${id}" failed to load`, err);
    return {
        id,
        render: (c) => `<div class="copy"><h2 class="h1" data-in="rise">${c.scenes.find((s) => s.id === id)?.title || id}</h2></div>`,
        pose: () => ({}),
    };
};

export const sceneList = await Promise.all(ids.map((id) => import(`./${id}.js`).then((m) => m.default, (err) => fallback(id, err))));
