import { toast } from 'sonner';

/** For buttons whose feature is not built yet. Says so plainly and claims nothing. */
export function comingSoon(feature: string, phase: number) {
  toast.info(`${feature} is not built yet`, {
    description: `It arrives in Phase ${phase}. Nothing was saved or sent.`,
  });
}
