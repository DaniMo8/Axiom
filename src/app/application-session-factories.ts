import { initializeAssetViewerUi, type AssetViewerUi } from "./asset-viewer-ui.ts";
import { initializeFrontendHub, type FrontendHub } from "./frontend-hub.ts";
import { initializeProjectUi, type ProjectUi } from "./project-ui.ts";
/** AX-SES-003 */
export function createHubApplicationSession(root: Document): FrontendHub { return initializeFrontendHub(root); }
/** AX-SES-004 */
export function createAssetViewerApplicationSession(root: Document): AssetViewerUi { return initializeAssetViewerUi(root); }
/** AX-SES-005 */
export async function createProjectApplicationSession(root: Document): Promise<ProjectUi> { return initializeProjectUi(root); }
