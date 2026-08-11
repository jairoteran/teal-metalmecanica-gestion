export function shouldUseE2EFixtures(nodeEnv: string | undefined, fixtureMode: string | undefined) {
  return nodeEnv !== "production" && fixtureMode === "1";
}

export const isE2EFixtureMode = shouldUseE2EFixtures(
  process.env.NODE_ENV,
  process.env.E2E_FIXTURE_MODE,
);
