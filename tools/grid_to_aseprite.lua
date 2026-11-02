-- Builds one tagged .aseprite from a sprite's src folder.
-- palette.txt holds "K=rrggbb" lines ("K=rrggbbaa" for translucent pixels like ground shadows); every other <anim>.txt becomes tag <anim>, with "---- <ms>" before each frame's rows. "." is transparent.
-- After a frame's rows, "== <layer>" starts the rows of an extra layer (e.g. a weapon) stacked above layer "main".
-- Every frame of every animation must share one canvas size, so the build fails on any mismatch.
-- Usage: aseprite -b --script-param dir=<src folder> --script-param out=<file.aseprite> --script grid_to_aseprite.lua
local fs, p = app.fs, app.params

local function lines(path)
  local t = {}
  for line in io.lines(path) do
    line = line:gsub("\r$", "")
    if #line > 0 then t[#t + 1] = line end
  end
  return t
end

local pal = {}
for _, line in ipairs(lines(fs.joinPath(p.dir, "palette.txt"))) do
  local k, hex, alpha = line:match("^(%S)=(%x%x%x%x%x%x)(%x?%x?)$")
  assert(k and #alpha ~= 1, "bad palette line: " .. line)
  pal[k] = Color{ r = tonumber(hex:sub(1, 2), 16), g = tonumber(hex:sub(3, 4), 16), b = tonumber(hex:sub(5, 6), 16), a = #alpha == 2 and tonumber(alpha, 16) or 255 }
end

local frames, tags, layerNames, known = {}, {}, { "main" }, { main = true }
local names = fs.listFiles(p.dir)
table.sort(names)
for _, name in ipairs(names) do
  if name ~= "palette.txt" and fs.fileExtension(name) == "txt" then
    local first = #frames + 1
    for _, line in ipairs(lines(fs.joinPath(p.dir, name))) do
      local dur = line:match("^%-%-%-%- (%d+)$")
      local layer = line:match("^== (%S+)$")
      if dur then
        frames[#frames + 1] = { dur = tonumber(dur), layers = { main = {} }, cur = "main", label = name .. " frame " .. (#frames + 2 - first) }
      else
        assert(#frames >= first, name .. ": rows before the first '---- <ms>' line")
        local f = frames[#frames]
        if layer then
          assert(not f.layers[layer], f.label .. ": layer '" .. layer .. "' given twice")
          if not known[layer] then known[layer] = true; layerNames[#layerNames + 1] = layer end
          f.layers[layer], f.cur = {}, layer
        else
          table.insert(f.layers[f.cur], line)
        end
      end
    end
    tags[#tags + 1] = { name = fs.fileTitle(name), from = first, to = #frames }
  end
end

local w, h = #frames[1].layers.main[1], #frames[1].layers.main
for _, f in ipairs(frames) do
  for layer, rows in pairs(f.layers) do
    local label = f.label .. (layer == "main" and "" or " layer " .. layer)
    assert(#rows == h, label .. " is " .. #rows .. " rows tall, expected " .. h)
    for _, r in ipairs(rows) do
      assert(#r == w, label .. " row is " .. #r .. " wide, expected " .. w .. ": " .. r)
      for c in r:gmatch(".") do assert(c == "." or pal[c], label .. ": unknown color key '" .. c .. "'") end
    end
  end
end

local spr = Sprite(w, h, ColorMode.RGB)
local layers = { main = spr.layers[1] }
layers.main.name = "main"
for i = 2, #layerNames do
  layers[layerNames[i]] = spr:newLayer()
  layers[layerNames[i]].name = layerNames[i]
end
for _ = 2, #frames do spr:newEmptyFrame() end
for i, f in ipairs(frames) do
  spr.frames[i].duration = f.dur / 1000
  for layer, rows in pairs(f.layers) do
    local img = Image(w, h, ColorMode.RGB)
    for y, r in ipairs(rows) do
      for x = 1, w do
        local c = pal[r:sub(x, x)]
        if c then img:drawPixel(x - 1, y - 1, c) end
      end
    end
    spr:newCel(layers[layer], i, img, Point(0, 0))
  end
end
for _, t in ipairs(tags) do spr:newTag(t.from, t.to).name = t.name end
spr:saveAs(p.out)
