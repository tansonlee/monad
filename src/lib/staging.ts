/** The staging branch, on Vercel. It has the same data, so its name and Mo's colour are how you tell it apart. */
export const isStaging = process.env.VERCEL_ENV === "preview";
export const appName = isStaging ? "Staging" : "Monad";
