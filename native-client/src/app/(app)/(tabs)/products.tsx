import { ProductCatalog } from '../../../components/ProductCatalog';
import { ScreenFrame } from '../../../components/ScreenFrame';
import { useWorkspaceId } from '../../../lib/records/hooks';
import { useLocale } from '../../../i18n';

export default function Products() {
  useLocale();
  const workspaceId = useWorkspaceId();
  // Keyed by workspace, so an open form never follows a switch into another one.
  return <ScreenFrame>{workspaceId ? <ProductCatalog key={workspaceId} workspaceId={workspaceId} /> : null}</ScreenFrame>;
}
