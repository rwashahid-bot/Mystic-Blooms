import Policy from '../../../../views/Policy/Policy';
import { loadStore } from '../../../../lib/api';
import { JsonLd, pageMetadata } from '../../../../lib/seo';

export const generateStaticParams = async () => Object.keys((await loadStore()).cms.policies).map((slug) => ({ slug }));
export const generateMetadata = async ({ params }) => pageMetadata(`/policies/${(await params).slug}`);

const Page = async ({ params }) => {
  const { slug } = await params;
  return (
    <>
      <JsonLd path={`/policies/${slug}`} />
      <Policy slug={slug} />
    </>
  );
};

export default Page;
