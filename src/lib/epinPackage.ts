type EpinPackage = {
  id: string;
  total_pv: number;
};

/** Resolve the active package whose PV matches the E-PIN snapshot. */
export const findMatchingEpinPackage = <T extends EpinPackage>(
  activePackages: readonly T[],
  epinPv: number | null,
  preferredPackage: T | null,
): T | null => {
  if (epinPv == null || epinPv < 0) return null;
  if (preferredPackage && Math.round(Number(preferredPackage.total_pv)) === epinPv) {
    return preferredPackage;
  }
  return activePackages.find((pkg) => Math.round(Number(pkg.total_pv)) === epinPv) ?? null;
};
