/* Placeholder scene: kpis */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'kpis',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'kpis').title, en: c.scenes.find((s) => s.id === 'kpis').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'kpis').title)}</h2>
        </div>`,
    pose: () => ({}),
};
