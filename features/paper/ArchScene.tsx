import {
  Anemone,
  BroadBranch,
  Mirrored,
  OliveBranch,
  PaperArch,
  PaperSheet,
  Pomegranate,
  Rosette,
} from '@/features/paper/Papercut';
import { cn } from '@/lib/utils';

/**
 * A full arch, dark at the edges and lit in the middle, with whatever is read standing in
 * the light. Goes behind its content, in any box that is `relative isolate`.
 *
 *   - `foliage`  the full papercut, with pomegranates, anemones and branches.
 *   - `bare`     the five sheets and nothing on them.
 *   - `single`   one sheet, for the quietest page.
 */
export function ArchScene({
  sheets = 'foliage',
  className,
}: {
  sheets?: 'foliage' | 'bare' | 'single';
  className?: string;
}) {
  if (sheets === 'single') {
    return (
      <PaperArch className={cn('paper-arch-single', className)}>
        <PaperSheet depth={5} />
      </PaperArch>
    );
  }
  return (
    <PaperArch className={className}>
      <Sheets bare={sheets === 'bare'} />
    </PaperArch>
  );
}

function Sheets({ bare }: { bare: boolean }) {
  if (bare) {
    return (
      <>
        <PaperSheet depth={5} />
        <PaperSheet depth={4} />
        <PaperSheet depth={3} />
        <PaperSheet depth={2} />
        <PaperSheet depth={1} />
      </>
    );
  }
  return (
    <>
      <PaperSheet depth={5}>
        <Mirrored>
          <OliveBranch className="-bottom-8 left-[calc(var(--edge)-1.5rem)] w-[clamp(5rem,14vw,13rem)] -rotate-12" />
          <OliveBranch className="top-[58%] left-[calc(var(--edge)-2.5rem)] w-[clamp(4rem,9vw,9rem)] max-lg:hidden" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={4}>
        <Mirrored>
          <BroadBranch className="-bottom-10 left-[calc(var(--edge)-2rem)] w-[clamp(6rem,16vw,16rem)] -rotate-6" />
          <OliveBranch className="top-[30rem] left-[calc(var(--edge)-2.25rem)] w-[clamp(3rem,9vw,9rem)] max-sm:hidden" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={3}>
        <Mirrored>
          <Pomegranate className="bottom-[22%] left-[calc(var(--edge)-1.25rem)] w-[clamp(2.75rem,8vw,7.5rem)] rotate-12" />
          <BroadBranch className="-bottom-16 left-[calc(var(--edge)-3rem)] w-[clamp(6rem,17vw,17rem)] -rotate-12" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={2}>
        <Mirrored>
          <OliveBranch className="top-[24rem] left-[calc(var(--edge)-3rem)] w-[clamp(4rem,10vw,11rem)] max-sm:hidden" />
          <Anemone className="bottom-[12%] left-[calc(var(--edge)-1.5rem)] w-[clamp(3rem,9vw,9rem)]" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={1}>
        <Mirrored>
          <BroadBranch className="-top-10 -left-6 w-[clamp(6.5rem,19vw,19rem)] rotate-90 text-(--paper-2)!" />
          <Rosette className="top-6 left-[24%] w-[clamp(0.9rem,2.2vw,2.2rem)] text-(--paper-4)! max-sm:hidden" />
          <Rosette className="top-[11rem] left-[1.5%] w-[clamp(1rem,2.6vw,2.6rem)] text-(--paper-4)! max-sm:hidden" />
          <BroadBranch className="-bottom-12 -left-10 w-[clamp(6rem,19vw,20rem)]" />
        </Mirrored>
      </PaperSheet>
    </>
  );
}
