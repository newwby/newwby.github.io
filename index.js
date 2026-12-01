function addContentBlock(arg_title, arg_text) {
  if (typeof(arg_title) !== "string" || typeof(arg_text) !== "string") {
    console.log("invalid argument type passed to addContentBlock, no content block created; "+
    `arguments passed: ${arg_title}, ${arg_text}`)
    return
  }

  const content_grid = document.querySelector("#content_grid")
  if (content_grid === null) {
    console.log("addContentBlock cannot locate content grid, no content block created")
    return
  }

  const new_div = document.createElement("div")
  new_div.classList.add("content_block")

  const new_body = document.createElement("div")
  new_body.classList.add("content_block_body")
  const new_header = document.createElement("h3")
  new_header.innerText = arg_title
  const new_subtext = document.createElement("p")
  new_subtext.innerText = arg_text

  content_grid.appendChild(new_div)
  new_div.appendChild(new_body)
  new_body.appendChild(new_header)
  new_body.appendChild(new_subtext)
}
