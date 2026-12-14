import pageFromMD from "@/libs/pageFromMD"

const { Page, metadata } = pageFromMD("md/projects.md", "/projects/")
export { metadata }
export default Page
