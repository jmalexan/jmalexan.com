import pageFromMD from "@/libs/pageFromMD"

const { Page, metadata } = pageFromMD("md/about.md")
export { metadata }
export default Page
