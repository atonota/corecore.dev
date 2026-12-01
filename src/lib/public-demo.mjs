// Public demo mode: while any demo item remains (content, settings or photos), every page shows a
// notice bar and carries noindex, and robots.txt disallows crawling. When the owner has replaced
// all demo content, the mode switches itself off and the strict publish lock applies.
import { demoItems } from '../../scripts/demo-items.mjs';

export const PUBLIC_DEMO = demoItems().length > 0;
