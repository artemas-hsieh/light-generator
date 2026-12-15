const $ = selector => document.querySelector(selector)
const choices = [...document.querySelectorAll('.choices button')]
const defaults = [
  {head:'#ACD9F0', tail:'#D1E6C8', eyes:0, mouth:0, angle:0},
  {head:'#E58E69', tail:'#F2C776', eyes:0, mouth:0, angle:0}
]
const variants = defaults.map(item => ({...item}))
let current = 0
let zoom = 100

// Below L=50%, scaling all RGB channels preserves HSL hue and saturation.
function limitLightness(hex){
  const rgb = hex.slice(1).match(/../g).map(channel=>parseInt(channel,16))
  const low = Math.min(...rgb)
  const sum = low+Math.max(...rgb)
  if(sum>=255) return hex.toUpperCase()
  if(!sum) return '#808080'
  return '#'+rgb.map(c=>Math.round(c*255/sum).toString(16).padStart(2,'0')).join('').toUpperCase()
}

const outlines = [
  'M107 418 C5 173 309 -49 479 199 C568 318 1066 1459 992 1490 C930 1536 226 678 107 418Z',
  'M88 86 L681 204 L279 610 Z'
]
// Measure just the rotated silhouette, not the corners of its original canvas.
const path = document.createElementNS('http://www.w3.org/2000/svg','path')
path.setAttribute('d',outlines[0])
const lengthOfTail = path.getTotalLength()
const contours = [
  Array.from({length:1024},(_,i)=>path.getPointAtLength(i*lengthOfTail/1024)),
  [new DOMPoint(88,86),new DOMPoint(681,204),new DOMPoint(279,610)]
]
function framing(index,angle){
  const rotation = new DOMMatrix().rotate(angle)
  const points = contours[index].map(p=>rotation.transformPoint(p))
  const xs = points.map(p=>p.x), ys = points.map(p=>p.y)
  const left = Math.min(...xs), top = Math.min(...ys)
  const w = Math.max(...xs)-left, h = Math.max(...ys)-top
  // Match the original export dimensions along the unrotated axes.
  const padding = index ? [167,166] : [187,179]
  const side = Math.abs(rotation.b)
  const width = Math.round(w+padding[0]+side*(padding[1]-padding[0]))
  const height = Math.round(h+padding[1]+side*(padding[0]-padding[1]))
  return [left-(width-w)/2,top-(height-h)/2,width,height]
}

function illustration(index, state, id, thumbnail = false) {
  const {head,tail,eyes,mouth,angle} = state
  const triangle = index === 1
  const [x,y,width,height] = framing(index,angle)
  // Carry the face around the head, then counter-rotate around the face itself.
  const pivot = triangle ? '333 267' : '282 248'
  const tilt = (triangle ? 9 : 12)*Math.sin(angle*Math.PI/180)
  const offset = eyes * (triangle ? 1.3 : 1.55)
  const wave = 6 + mouth * .36
  const zigzag = Array.from({length:8},(_,i) =>
    `${i*17-59.5},${i%2 ? -wave : wave}`).join(' ')
  const brightness = color => [0.299,0.587,0.114].reduce((total,weight,i)=>
    total + weight * parseInt(color.slice(i*2+1,i*2+3),16),0)
  const mix = triangle ? .3 : .14
  const ink = brightness(head)*(1-mix)+brightness(tail)*mix < 115 ? '#fffefa' : '#302f2b'
  const face = triangle ? `
    <path d="M${282-offset} 228l23 11 M${361+offset} 250l24 -2
      M302 292 Q331 ${322+mouth*1.9} 360 296"/>` : `
    <circle cx="${224-offset}" cy="210" r="${thumbnail?17:7.5}" fill="${ink}" stroke="none"/>
    <circle cx="${317+offset}" cy="217" r="${thumbnail?17:7.5}" fill="${ink}" stroke="none"/>
    <polyline transform="translate(294 287) rotate(-8)" points="${zigzag}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width*2}" height="${height*2}"
    viewBox="${x} ${y} ${width} ${height}" stroke="none" aria-hidden="true">
    <defs>
      <linearGradient id="${id}color" gradientUnits="userSpaceOnUse" ${triangle
        ? 'x1="371" y1="134" x2="278" y2="602"'
        : 'x1="200" y1="105" x2="883" y2="1450"'}>
        <stop stop-color="${head}"/><stop offset="${triangle?1:.72}" stop-color="${tail}"/>
      </linearGradient>
      <filter id="${id}fog" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
        <feGaussianBlur stdDeviation="${triangle?21:22}"/>
      </filter>
    </defs>
    <g transform="rotate(${angle})">
      <path d="${outlines[index]}" fill="url(#${id}color)" filter="url(#${id}fog)"/>
      <g transform="rotate(${tilt-angle} ${pivot})" stroke="${ink}" fill="none" stroke-width="${thumbnail?(triangle?16:18):8.5}" stroke-linecap="round" stroke-linejoin="round">${face}</g>
    </g>
  </svg>`
}

function render(){
  const state = variants[current]
  choices.forEach((button,i) => button.setAttribute('aria-pressed',i===current))
  $('#art').innerHTML = illustration(current,state,'preview')
  const svg = $('#art svg')
  sizeButtons.forEach((button,i)=>{
    const [w,h] = dimensions(svg,i)
    button.querySelector('span').textContent = `${w} × ${h} px`
  })
  const box = svg.viewBox.baseVal
  const anchor = current ? new DOMPoint(333,267) : new DOMPoint(282,248)
  const pos = anchor.matrixTransform(new DOMMatrix().rotate(state.angle))
  $('#art').style.transformOrigin = `${100*(pos.x-box.x)/box.width}% ${100*(pos.y-box.y)/box.height}%`
  $('#art').setAttribute('aria-label',choices[current].textContent.trim())
  $('#gradient').style.background = `linear-gradient(to right,${state.head},${state.tail})`
  for(const [key,value] of Object.entries(state)){
    const input = $('#'+key)
    if(input.type==='color'){
      input.nextElementSibling.style.background = value
      if(input.value !== value.toLowerCase()) input.value = value
    } else {
      input.value = value
      input.style.setProperty('--level',`${100*(value-input.min)/(input.max-input.min)}%`)
    }
    $(`output[for="${key}"]`).value = key==='angle' ? `${value}°` : value>0 ? '+'+value : value
  }
}

choices.forEach((button,i)=>{
  button.querySelector('span').innerHTML = illustration(i,defaults[i],'sample'+i,true)
  button.onclick = () => { current=i; setZoom(100); render() }
})
let lightnessTimer
function notifyLightnessLimit(){
  const note = $('#lightness-note')
  if(!note.textContent) note.textContent = '已調至最低明度 50%'
  clearTimeout(lightnessTimer)
  lightnessTimer = setTimeout(()=>{ note.textContent = '' },4000)
}
document.querySelectorAll('input').forEach(input=>{
  input.oninput = () => {
    const value = input.type==='range' ? input.valueAsNumber : limitLightness(input.value)
    if(input.type==='color' && value!==input.value.toUpperCase()) notifyLightnessLimit()
    variants[current][input.id] = value
    render()
  }
})
$('#exchange').onclick = () => {
  const state = variants[current]
  ;[state.head,state.tail] = [state.tail,state.head]
  render()
}
$('#random').onclick = () => {
  const palette = ['#ABCEF6','#F8BC9F','#D1B9F2','#A5DDCC','#F2A6BA','#F4D889','#C3E89B','#87C9DB','#EA906B']
  const pick = () => palette.splice(Math.floor(Math.random()*palette.length),1)[0]
  Object.assign(variants[current],{head:pick(),tail:pick()})
  render()
}
$('#restore').onclick = () => {
  variants[current] = {...defaults[current]}
  setZoom(100)
  render()
}
function setZoom(value){
  zoom = value
  $('#art').style.transform = `scale(${zoom/100})`
  $('#scale').textContent = zoom+'%'
  $('#minus').disabled = zoom<=50
  $('#plus').disabled = zoom>=200
}
$('#minus').onclick = () => setZoom(zoom-25)
$('#plus').onclick = () => setZoom(zoom+25)
$('#scale').onclick = () => setZoom(100)
$('#full').onclick = () => {
  const large = $('.stage').classList.toggle('large')
  $('aside').inert = $('header').inert = large
  $('#full use').setAttribute('href',large?'#close':'#expand')
  $('#full').setAttribute('aria-label',large?'關閉預覽':'放大預覽')
}
document.onkeydown = e => {
  if(e.key==='Escape' && $('.large') && !$('#manual-copy').open) $('#full').click()
}

async function clipboardPNG(){
  const svg = $('#art svg').cloneNode(true)
  const {width,height} = svg.viewBox.baseVal
  const scale = 1600/Math.max(width,height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width*scale)
  canvas.height = Math.round(height*scale)
  svg.setAttribute('width',canvas.width)
  svg.setAttribute('height',canvas.height)
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
  await image.decode()
  canvas.getContext('2d').drawImage(image,0,0)
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error('PNG encoding failed')),'image/png')
  })
}

const manualCopy = $('#manual-copy')
const copyImage = $('#manual-copy img')
manualCopy.onclose = () => {
  URL.revokeObjectURL(copyImage.src)
  copyImage.removeAttribute('src')
}
let copyTimer
$('#copy').onclick = async () => {
  const label = $('#copy span')
  clearTimeout(copyTimer)
  $('#copy').disabled = true
  label.textContent = '複製中…'
  const png = clipboardPNG()
  try {
    // Safari requires write() during the tap, before PNG encoding finishes.
    await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
    label.textContent = '已複製'
  } catch {
    try {
      copyImage.src = URL.createObjectURL(await png)
      manualCopy.showModal()
      label.textContent = '複製圖片'
    } catch {
      label.textContent = '請再試一次'
    }
  } finally {
    $('#copy').disabled = false
    copyTimer = setTimeout(()=>{ label.textContent = '複製圖片' },2000)
  }
}

// Encode strips instead of allocating a poster-sized canvas on the device.
const crcTable = Uint32Array.from({length:256},(_,value)=>{
  for(let bit=0;bit<8;bit++) value = (value>>>1) ^ ((value&1) ? 0xedb88320 : 0)
  return value
})
function pngChunk(type,bytes){
  const chunk = new Uint8Array(bytes.length+12)
  const data = new DataView(chunk.buffer)
  data.setUint32(0,bytes.length)
  chunk.set(new TextEncoder().encode(type),4)
  chunk.set(bytes,8)
  let crc = 0xffffffff
  for(const byte of chunk.subarray(4,-4)) crc = (crc>>>8)^crcTable[(crc^byte)&255]
  data.setUint32(chunk.length-4,~crc)
  return chunk
}
async function posterPNG(svg,width,height){
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0,width)
  view.setUint32(4,height)
  header.set([8,6],8) // 8-bit RGBA
  const density = new Uint8Array(9)
  const ppm = Math.round(300/0.0254)
  new DataView(density.buffer).setUint32(0,ppm)
  new DataView(density.buffer).setUint32(4,ppm)
  density[8] = 1
  const parts = [new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('pHYs',density)]
  const compressor = new CompressionStream('deflate')
  const writer = compressor.writable.getWriter()
  const finished = compressor.readable.pipeTo(new WritableStream({
    write(bytes){ parts.push(pngChunk('IDAT',bytes)) }
  }))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.floor(4000000/width)
  const context = canvas.getContext('2d',{willReadFrequently:true})
  const stride = width*4
  const box = svg.viewBox.baseVal
  const step = box.height/height
  const top = box.y
  svg.setAttribute('width',width)
  svg.setAttribute('preserveAspectRatio','none')
  for(let y=0;y<height;y+=canvas.height){
    const rows = Math.min(canvas.height,height-y)
    svg.setAttribute('height',rows)
    box.y = top+y*step
    box.height = rows*step
    const image = new Image()
    image.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
    await image.decode()
    context.clearRect(0,0,width,rows)
    context.drawImage(image,0,0)
    const pixels = context.getImageData(0,0,width,rows).data
    const scanlines = new Uint8Array((stride+1)*rows)
    for(let row=0;row<rows;row++){
      // Each PNG scanline starts with a zero (no filter).
      scanlines.set(pixels.subarray(row*stride,(row+1)*stride),row*(stride+1)+1)
    }
    await writer.write(scanlines)
    $('#save span').textContent = `匯出 ${Math.floor(100*(y+rows)/height)}%`
  }
  await writer.close()
  await finished
  parts.push(pngChunk('IEND',new Uint8Array()))
  return new Blob(parts,{type:'image/png'})
}

const sizeButtons = [...document.querySelectorAll('#resolution button')]
const sizeKey = 'light-generator.png-size'
let selectedSize = 1
try {
  const saved = localStorage.getItem(sizeKey)
  if(['0','1','2'].includes(saved)) selectedSize = Number(saved)
} catch { /* Storage can be disabled. */ }
function markSize(){
  sizeButtons.forEach((option,j)=>option.setAttribute('aria-pressed',j===selectedSize))
}
markSize()
function dimensions(svg,i){
  // Half an A0 including the transparent margins, at 300 ppi.
  const {width,height} = svg.viewBox.baseVal
  const longEdge = Math.ceil(1189/2/25.4*300)*2**(1-i)
  return [width,height].map(side=>Math.round(side*longEdge/Math.max(width,height)))
}
function showSizes(open){
  $('#resolution').hidden = !open
  $('#sizes').setAttribute('aria-expanded',open)
}
$('#sizes').onclick = () => showSizes($('#resolution').hidden)
sizeButtons.forEach((button,i)=>{
  button.onclick = () => {
    selectedSize = i
    markSize()
    try { localStorage.setItem(sizeKey,String(i)) } catch { /* Keep this session's selection. */ }
    showSizes(false)
    $('#sizes').focus()
  }
})
document.addEventListener('click',event=>{
  if(!event.target.closest('.export')) showSizes(false)
})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !$('#resolution').hidden){
    showSizes(false)
    $('#sizes').focus()
  }
})
$('.export').addEventListener('focusout',event=>{
  if(!event.currentTarget.contains(event.relatedTarget)) showSizes(false)
})
$('#save').onclick = async () => {
  showSizes(false)
  const name = choices[current].textContent.trim()
  const [width,height] = dimensions($('#art svg'),selectedSize)
  const svg = $('#art svg').cloneNode(true)
  $('#save').disabled = true
  $('#save span').textContent = '匯出 0%'
  try {
    const blob = await posterPNG(svg,width,height)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name+'.png'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  } catch {
    alert('圖片匯出失敗，請再試一次。')
  } finally {
    $('#save').disabled = false
    $('#save span').textContent = '下載 PNG'
  }
}
render()
