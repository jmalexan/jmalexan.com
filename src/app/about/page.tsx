import pageFromMD from "@/libs/pageFromMD"

const { Page, metadata } = pageFromMD("md/about.md", "/about/")
export { metadata }
export default Page
