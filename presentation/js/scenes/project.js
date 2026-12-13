/* Placeholder scene: project */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'project',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'project').title, en: c.scenes.find((s) => s.id === 'project').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'project').title)}</h2>
        </div>`,
    pose: () => ({}),
};
