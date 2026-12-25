import { createFileRoute, notFound } from '@tanstack/react-router';
import { StudioCameraFeature } from '@/components/weechat/studio-camera';
import { isStudioFeature, studioFeatureCopy } from '@/lib/weechat/studio-camera';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/studio-camera/$fonction')({
  beforeLoad: ({ params }) => { if (!isStudioFeature(params.fonction)) throw notFound(); },
  head: ({ params }) => { const c = isStudioFeature(params.fonction) ? studioFeatureCopy.fr[params.fonction] : null; return pageHead(c ? `${c.name} | Studio Caméra Weechat` : 'Studio Caméra Weechat', c?.about ?? 'Studio Caméra Weechat.'); },
  component: FeaturePage,
});

function FeaturePage() {
  const { fonction } = Route.useParams();
  return isStudioFeature(fonction) ? <StudioCameraFeature id={fonction} /> : null;
}
