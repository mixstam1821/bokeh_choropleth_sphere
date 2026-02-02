
// ChoroplethSphere.ts - Enhanced version with improved coastline rendering, lighting, and new features
import * as p from "core/properties"
import {LayoutDOM, LayoutDOMView} from "models/layouts/layout_dom"
import {div} from "core/dom"
import {projectSphere} from "./projections"
import {getPalette, valueToColor, getValueRange} from "./palettes"

interface ScatterPoint {
  lon: number; lat: number; size?: number; color?: string
  border_color?: string; border_width?: number; label?: string
}
interface Line {
  coords: Array<[number, number]>; color?: string; width?: number; label?: string
}
interface Bar {
  lon: number
  lat: number
  height: number
  width?: number
  color?: string
  border_color?: string
  border_width?: number
  label?: string
}
interface Trajectory {
  coords: Array<{lon: number, lat: number, altitude: number}>
  color?: string
  width?: number
  show_points?: boolean
  point_size?: number
  point_color?: string
  label?: string
}

export class ChoroplethSphereView extends LayoutDOMView {
  declare model: ChoroplethSphere
  private container_el?: HTMLDivElement
  private canvas?: HTMLCanvasElement
  private ctx?: CanvasRenderingContext2D
  private colorbar_canvas?: HTMLCanvasElement
  private colorbar_ctx?: CanvasRenderingContext2D
  private tooltip_el?: HTMLDivElement
  private mouse_x = 0
  private mouse_y = 0
  private is_dragging = false
  private drag_start_x = 0
  private drag_start_y = 0
  private drag_start_rotation = 0
  private drag_start_tilt = 0
  private hovered_feature: any = null
  private animation_id?: number
  private rotation_resume_timeout?: number

  override get child_models(): LayoutDOM[] { return [] }
  
  override connect_signals(): void {
    super.connect_signals()
    this.connect(this.model.properties.rotation.change, () => this.render_map())
    this.connect(this.model.properties.tilt.change, () => this.render_map())
    this.connect(this.model.properties.zoom.change, () => this.render_map())
    this.connect(this.model.properties.choropleth_data.change, () => this.render_map())
    this.connect(this.model.properties.scatter_data.change, () => this.render_map())
    this.connect(this.model.properties.line_data.change, () => this.render_map())
    this.connect(this.model.properties.bar_data.change, () => this.render_map())
    this.connect(this.model.properties.trajectory_data.change, () => this.render_map())
    this.connect(this.model.properties.background_color.change, () => {
      if (this.container_el) {
        this.container_el.style.background = this.model.background_color
      }
    })
    this.connect(this.model.properties.choropleth_palette.change, () => {
      this.render_map()
      this.render_colorbar()
    })
    this.connect(this.model.properties.show_colorbar.change, () => {
      if (this.colorbar_canvas) {
        this.colorbar_canvas.style.display = this.model.show_colorbar ? 'block' : 'none'
      }
    })
    this.connect(this.model.properties.autorotate.change, () => {
      if (this.model.autorotate) {
        this.start_autorotation()
      } else {
        this.stop_autorotation()
      }
    })
    this.connect(this.model.properties.enable_lighting.change, () => this.render_map())
    this.connect(this.model.properties.light_azimuth.change, () => this.render_map())
    this.connect(this.model.properties.light_elevation.change, () => this.render_map())
    this.connect(this.model.properties.light_intensity.change, () => this.render_map())
    this.connect(this.model.properties.ambient_light.change, () => this.render_map())
    this.connect(this.model.properties.custom_bins.change, () => this.render_colorbar())
    this.connect(this.model.properties.custom_bin_colors.change, () => this.render_colorbar())
    this.connect(this.model.properties.custom_bin_labels.change, () => this.render_colorbar())
  }

  override render(): void {
    super.render()
    const width = this.model.width ?? 1000
    const height = this.model.height ?? 600
    
    this.container_el = div({style: {
      width: `${width + 180}px`,
      height: `${height}px`,
      background: this.model.background_color,
      position: 'relative',
      display: 'flex',
      cursor: 'grab'
    }})
    
    // Main canvas
    this.canvas = document.createElement('canvas')
    this.canvas.width = width
    this.canvas.height = height
    this.container_el.appendChild(this.canvas)
    
    // Colorbar canvas
    if (this.model.show_colorbar) {
      this.colorbar_canvas = document.createElement('canvas')
      this.colorbar_canvas.width = 180
      this.colorbar_canvas.height = height
      this.colorbar_canvas.style.marginLeft = '-20px'
      this.container_el.appendChild(this.colorbar_canvas)
      this.colorbar_ctx = this.colorbar_canvas.getContext('2d')!
    }
    
    // Tooltip
    this.tooltip_el = div({style: {
      position: 'absolute',
      background: 'rgba(0, 0, 0, 0.9)',
      color: 'white',
      padding: '10px 14px',
      borderRadius: '6px',
      fontSize: '13px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      pointerEvents: 'none',
      display: 'none',
      zIndex: '1000',
      border: '1px solid rgba(255, 255, 255, 0.3)',
      whiteSpace: 'nowrap',
      maxWidth: '300px',
      boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)'
    }})
    this.container_el.appendChild(this.tooltip_el)
    
    this.setup_interactions()
    this.shadow_el.appendChild(this.container_el)
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!
    this.render_map()
    this.render_colorbar()
    
    if (this.model.autorotate) {
      this.start_autorotation()
    }
  }

  private render_colorbar(): void {
    if (!this.colorbar_ctx || !this.colorbar_canvas || !this.model.show_colorbar) return
    if (!this.model.choropleth_data.features || this.model.choropleth_data.features.length === 0) return
    
    const ctx = this.colorbar_ctx
    const canvas = this.colorbar_canvas
    const width = canvas.width
    const height = canvas.height
    
    // Clear with background color
    ctx.fillStyle = this.model.background_color
    ctx.fillRect(0, 0, width, height)
    
    const features = this.model.choropleth_data.features
    const values = features.map((f: any) => f.properties[this.model.choropleth_value_field])
      .filter((v: any) => v !== null && v !== undefined && !isNaN(v))
    
    if (values.length === 0) return
    
    // Use custom bins if provided, otherwise auto-generate
    let bin_edges: number[]
    let bin_colors: string[]
    let bin_labels: string[]
    
    if (this.model.custom_bins && this.model.custom_bins.length > 0) {
      // Custom bins mode
      bin_edges = this.model.custom_bins
      bin_colors = this.model.custom_bin_colors || []
      bin_labels = this.model.custom_bin_labels || []
      
      // Fill in missing colors with palette
      if (bin_colors.length < bin_edges.length - 1) {
        const palette = getPalette(this.model.choropleth_palette)
        for (let i = bin_colors.length; i < bin_edges.length - 1; i++) {
          const color_idx = Math.floor((i / (bin_edges.length - 2)) * (palette.length - 1))
          bin_colors.push(palette[color_idx])
        }
      }
      
      // Fill in missing labels
      for (let i = bin_labels.length; i < bin_edges.length; i++) {
        bin_labels.push(bin_edges[i].toFixed(1))
      }
    } else {
      // Auto-generate bins
      const palette = getPalette(this.model.choropleth_palette)
      const {vmin, vmax} = getValueRange(values, this.model.choropleth_vmin, this.model.choropleth_vmax)
      const n_bins = Math.min(8, palette.length)
      
      bin_edges = []
      bin_colors = []
      bin_labels = []
      
      for (let i = 0; i <= n_bins; i++) {
        const frac = i / n_bins
        const value = vmin + (vmax - vmin) * frac
        bin_edges.push(value)
        bin_labels.push(value.toFixed(1))
        
        if (i < n_bins) {
          const color_idx = Math.floor((i / n_bins) * (palette.length - 1))
          bin_colors.push(palette[color_idx])
        }
      }
    }
    
    const n_bins = bin_edges.length - 1
    const bar_width = 40
    const bar_x = 50
    const bar_y_start = height * 0.15
    const bar_y_end = height * 0.85
    const total_height = bar_y_end - bar_y_start
    const bin_height = total_height / n_bins
    
    // Draw discrete color bins (REVERSED - highest values on top)
    for (let i = 0; i < n_bins; i++) {
      const reversed_i = n_bins - 1 - i  // Reverse the index
      const color = bin_colors[reversed_i]
      const y = bar_y_start + i * bin_height
      
      ctx.fillStyle = color
      ctx.fillRect(bar_x, y, bar_width, bin_height + 1)
      
      // Border for each bin
      ctx.strokeStyle = this.model.colorbar_text_color
      ctx.lineWidth = 0.5
      ctx.strokeRect(bar_x, y, bar_width, bin_height)
    }
    
    // Outer border
    ctx.strokeStyle = this.model.colorbar_text_color
    ctx.lineWidth = 1.5
    ctx.strokeRect(bar_x, bar_y_start, bar_width, total_height)
    
    // Draw labels for discrete bins (REVERSED)
    ctx.fillStyle = this.model.colorbar_text_color
    ctx.font = '12px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'left'
    
    for (let i = 0; i <= n_bins; i++) {
      const reversed_i = n_bins - i  // Reverse the index
      const y = bar_y_start + i * bin_height
      
      // Tick mark
      ctx.beginPath()
      ctx.moveTo(bar_x + bar_width, y)
      ctx.lineTo(bar_x + bar_width + 5, y)
      ctx.stroke()
      
      // Label
      const label = bin_labels[reversed_i]
      ctx.fillText(label, bar_x + bar_width + 10, y + 4)
    }
    
    // Title
    if (this.model.colorbar_title) {
      ctx.save()
      ctx.translate(20, height / 2)
      ctx.rotate(-Math.PI / 2)
      ctx.textAlign = 'center'
      ctx.font = 'bold 14px system-ui, -apple-system, sans-serif'
      ctx.fillStyle = this.model.colorbar_text_color
      ctx.fillText(this.model.colorbar_title, 0, 0)
      ctx.restore()
    }
  }

  private setup_interactions(): void {
    if (!this.canvas) return
    
    this.canvas.onmousedown = (e) => {
      this.is_dragging = true
      this.drag_start_x = e.clientX
      this.drag_start_y = e.clientY
      this.drag_start_rotation = this.model.rotation
      this.drag_start_tilt = this.model.tilt
      this.container_el!.style.cursor = 'grabbing'
      this.stop_autorotation()
      if (this.rotation_resume_timeout) clearTimeout(this.rotation_resume_timeout)
    }
    
    this.canvas.onmousemove = (e) => {
      const rect = this.canvas!.getBoundingClientRect()
      this.mouse_x = e.clientX - rect.left
      this.mouse_y = e.clientY - rect.top
      
      if (this.is_dragging) {
        const dx = e.clientX - this.drag_start_x
        const dy = e.clientY - this.drag_start_y
        this.model.rotation = (this.drag_start_rotation + dx * 0.5) % 360
        this.model.tilt = Math.max(-90, Math.min(90, this.drag_start_tilt - dy * 0.5))
      } else if (this.model.enable_hover) {
        this.update_hover()
      }
    }
    
    this.canvas.onmouseup = () => {
      this.is_dragging = false
      this.container_el!.style.cursor = 'grab'
      
      if (this.model.autorotate) {
        this.rotation_resume_timeout = window.setTimeout(() => {
          this.start_autorotation()
        }, 2000)
      }
    }
    
    this.canvas.onmouseleave = () => {
      this.is_dragging = false
      this.container_el!.style.cursor = 'grab'
      if (this.tooltip_el) this.tooltip_el.style.display = 'none'
      
      if (this.hovered_feature !== null) {
        this.hovered_feature = null
        this.render_map()
      }
    }
    
    this.canvas.onwheel = (e) => {
      e.preventDefault()
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      this.model.zoom = Math.max(0.5, Math.min(3, this.model.zoom * delta))
    }
  }

  private render_map(): void {
    if (!this.ctx || !this.canvas) return
    
    const ctx = this.ctx
    const width = this.canvas.width
    const height = this.canvas.height
    
    const scale = (Math.min(width, height) / 2) * 0.85 * this.model.zoom
    const cx = width / 2
    const cy = height / 2
    
    const angle_rad = -this.model.rotation * Math.PI / 180
    const tilt_rad = this.model.tilt * Math.PI / 180
    
    const cos_angle = Math.cos(angle_rad)
    const sin_angle = Math.sin(angle_rad)
    const cos_tilt = Math.cos(tilt_rad)
    const sin_tilt = Math.sin(tilt_rad)
    
    // Calculate light direction if lighting enabled
    let light_x = 0, light_y = 0, light_z = 0
    if (this.model.enable_lighting) {
      const azimuth_rad = this.model.light_azimuth * Math.PI / 180
      const elevation_rad = this.model.light_elevation * Math.PI / 180
      
      light_x = Math.cos(elevation_rad) * Math.cos(azimuth_rad)
      light_y = Math.cos(elevation_rad) * Math.sin(azimuth_rad)
      light_z = Math.sin(elevation_rad)
    }
    
    // Clear canvas with background
    ctx.fillStyle = this.model.background_color
    ctx.fillRect(0, 0, width, height)
    
    // Draw ocean sphere
    ctx.beginPath()
    ctx.arc(cx, cy, scale, 0, 2 * Math.PI)
    ctx.fillStyle = this.model.ocean_color
    ctx.fill()
    
    // Draw land mask layer (all countries in land_color)
    if (this.model.choropleth_data.features) {
      const sorted_land = this.compute_feature_depths(this.model.choropleth_data.features, 
                                                      cos_angle, sin_angle, cos_tilt, sin_tilt)
      
      for (const item of sorted_land) {
        this.draw_feature(item.feature, this.model.land_color, cos_angle, sin_angle, 
                         cos_tilt, sin_tilt, scale, cx, cy, false, light_x, light_y, light_z)
      }
      
      // Draw choropleth layer (only countries with data)
      const palette = getPalette(this.model.choropleth_palette)
      const features = this.model.choropleth_data.features
      const values = features.map((f: any) => f.properties[this.model.choropleth_value_field])
        .filter((v: any) => v !== null && v !== undefined && !isNaN(v))
      
      if (values.length > 0) {
        const {vmin, vmax} = getValueRange(values, this.model.choropleth_vmin, this.model.choropleth_vmax)
        const features_with_data = features.filter((f: any) => {
          const val = f.properties[this.model.choropleth_value_field]
          return val !== null && val !== undefined && !isNaN(val)
        })
        
        const sorted_choro = this.compute_feature_depths(features_with_data, 
                                                         cos_angle, sin_angle, cos_tilt, sin_tilt)
        
        for (const item of sorted_choro) {
          const value = item.feature.properties[this.model.choropleth_value_field]
          let color: string

          if (this.model.custom_bins && this.model.custom_bins.length > 0) {
            color =
              this.value_to_custom_bin_color(value) ??
              this.model.land_color
          } else {
            color = valueToColor(
              value,
              palette,
              vmin,
              vmax,
              this.model.land_color
            )
          }
                    const is_hovered = item.index === this.hovered_feature
          this.draw_feature(item.feature, color, cos_angle, sin_angle, cos_tilt, sin_tilt, 
                           scale, cx, cy, is_hovered, light_x, light_y, light_z)
        }
      }
    }
    
    // Draw coastlines with improved rendering
    if (this.model.show_coastlines && this.model.coast_lons.length > 0) {
      this.draw_coastlines(cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)
    }
    
    // Draw overlays
    this.draw_lines(cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)
    this.draw_trajectories(cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)
    this.draw_bars(cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)
    this.draw_scatter(cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)
  }

  private compute_feature_depths(features: any[], cos_angle: number, sin_angle: number, 
                                 cos_tilt: number, sin_tilt: number): any[] {
    return features.map((feature: any, index: number) => {
      const coords = feature.geometry.coordinates
      let count = 0
      let avg_depth = 0
      
      const process_ring = (ring: any[]) => {
        for (const coord of ring) {
          const p = projectSphere(coord[0], coord[1], cos_angle, sin_angle, cos_tilt, sin_tilt)
          if (p.visible) {
            avg_depth += p.depth
            count++
          }
        }
      }
      
      if (feature.geometry.type === 'Polygon') {
        for (const ring of coords) process_ring(ring)
      } else if (feature.geometry.type === 'MultiPolygon') {
        for (const polygon of coords) for (const ring of polygon) process_ring(ring)
      }
      
      return { feature, index, depth: count > 0 ? avg_depth / count : 0 }
    }).sort((a: any, b: any) => a.depth - b.depth)
  }

  private draw_feature(feature: any, color: string, cos_angle: number, sin_angle: number,
                      cos_tilt: number, sin_tilt: number, scale: number, cx: number, cy: number,
                      is_hovered: boolean = false, light_x: number = 0, light_y: number = 0, light_z: number = 0): void {
    if (!this.ctx) return
    const ctx = this.ctx
    const coords = feature.geometry.coordinates
    
    // Apply lighting if enabled
    let final_color = color
    if (this.model.enable_lighting) {
      // Calculate centroid for lighting
      let sum_lon = 0, sum_lat = 0, count = 0
      
      const process_ring = (ring: any[]) => {
        for (const coord of ring) {
          sum_lon += coord[0]
          sum_lat += coord[1]
          count++
        }
      }
      
      if (feature.geometry.type === 'Polygon') {
        for (const ring of coords) process_ring(ring)
      } else if (feature.geometry.type === 'MultiPolygon') {
        for (const polygon of coords) for (const ring of polygon) process_ring(ring)
      }
      
      if (count > 0) {
        const avg_lon = sum_lon / count
        const avg_lat = sum_lat / count
        const lighting_factor = this.calculate_lighting(avg_lon, avg_lat, light_x, light_y, light_z)
        final_color = this.apply_lighting(color, lighting_factor)
      }
    }
    
    ctx.fillStyle = final_color
    ctx.strokeStyle = is_hovered ? this.model.hover_border_color : this.model.border_color
    ctx.lineWidth = is_hovered ? this.model.hover_border_width : this.model.border_width
    
    const draw_ring = (ring: any[]) => {
      ctx.beginPath()
      let first = true
      let visible_count = 0
      
      for (const coord of ring) {
        const p = projectSphere(coord[0], coord[1], cos_angle, sin_angle, cos_tilt, sin_tilt)
        if (p.visible) {
          const px = cx + p.x * scale
          const py = cy - p.y * scale
          if (first) {
            ctx.moveTo(px, py)
            first = false
          } else {
            ctx.lineTo(px, py)
          }
          visible_count++
        } else {
          first = true
        }
      }
      
      if (visible_count > 2) {
        ctx.closePath()
        ctx.fill()
        if (this.model.border_width > 0 || is_hovered) {
          ctx.stroke()
        }
      }
    }
    
    if (feature.geometry.type === 'Polygon') {
      for (const ring of coords) draw_ring(ring)
    } else if (feature.geometry.type === 'MultiPolygon') {
      for (const polygon of coords) for (const ring of polygon) draw_ring(ring)
    }
  }

  private draw_coastlines(cos_angle: number, sin_angle: number, cos_tilt: number, 
                         sin_tilt: number, scale: number, cx: number, cy: number): void {
    if (!this.ctx) return
    const ctx = this.ctx
    const coast_lons = this.model.coast_lons
    const coast_lats = this.model.coast_lats
    
    ctx.strokeStyle = this.model.coastline_color
    ctx.lineWidth = this.model.coastline_width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    
    // Draw with segment-by-segment approach for better edge handling
    for (let i = 0; i < coast_lons.length - 1; i++) {
      // Skip null markers
      if (coast_lons[i] === null || coast_lons[i + 1] === null) {
        continue
      }
      
      const p1 = projectSphere(coast_lons[i], coast_lats[i], cos_angle, sin_angle, cos_tilt, sin_tilt)
      const p2 = projectSphere(coast_lons[i + 1], coast_lats[i + 1], cos_angle, sin_angle, cos_tilt, sin_tilt)
      
      // Only draw if both points are visible
      if (p1.visible && p2.visible) {
        const px1 = cx + p1.x * scale
        const py1 = cy - p1.y * scale
        const px2 = cx + p2.x * scale
        const py2 = cy - p2.y * scale
        
        // Calculate alpha based on average depth for smooth fading
        const avg_depth = (p1.depth + p2.depth) / 2
        let alpha: number
        if (avg_depth > 0.1) {
          alpha = 1.0
        } else if (avg_depth < -0.3) {
          alpha = 0.1
        } else {
          const t = (avg_depth - (-0.3)) / (0.1 - (-0.3))
          alpha = 0.1 + (1.0 - 0.1) * (t * t)
        }
        
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.moveTo(px1, py1)
        ctx.lineTo(px2, py2)
        ctx.stroke()
      }
    }
    
    ctx.globalAlpha = 1.0
  }

  private draw_scatter(cos_angle: number, sin_angle: number, cos_tilt: number, 
                      sin_tilt: number, scale: number, cx: number, cy: number): void {
    if (!this.ctx || !this.model.scatter_data.length) return
    const ctx = this.ctx
    
    const sorted_points = this.model.scatter_data.map((point: ScatterPoint) => {
      const p = projectSphere(point.lon, point.lat, cos_angle, sin_angle, cos_tilt, sin_tilt)
      return {...point, ...p}
    }).filter((p: any) => p.visible).sort((a: any, b: any) => a.depth - b.depth)
    
    for (const point of sorted_points) {
      const px = cx + point.x * scale
      const py = cy - point.y * scale
      const size = point.size || 5
      const color = point.color || this.model.scatter_color
      
      ctx.beginPath()
      ctx.arc(px, py, size, 0, 2 * Math.PI)
      ctx.fillStyle = color
      ctx.fill()
      
      if (point.border_width && point.border_width > 0) {
        ctx.strokeStyle = point.border_color || '#000000'
        ctx.lineWidth = point.border_width
        ctx.stroke()
      }
    }
  }

  private draw_lines(cos_angle: number, sin_angle: number, cos_tilt: number, 
                    sin_tilt: number, scale: number, cx: number, cy: number): void {
    if (!this.ctx || !this.model.line_data.length) return
    const ctx = this.ctx
    
    for (const line of this.model.line_data as Line[]) {
      const color = line.color || this.model.line_color
      const width = line.width || 2
      
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      
      let first = true
      
      for (let i = 0; i < line.coords.length; i++) {
        const coord = line.coords[i]
        
        if (i > 0) {
          const prev_coord = line.coords[i - 1]
          const interpolated = this.interpolate_great_circle(
            prev_coord[0], prev_coord[1], 
            coord[0], coord[1], 
            20
          )
          
          for (const interp_coord of interpolated) {
            const p = projectSphere(interp_coord[0], interp_coord[1], cos_angle, sin_angle, cos_tilt, sin_tilt)
            
            if (p.visible) {
              const px = cx + p.x * scale
              const py = cy - p.y * scale
              
              if (first) {
                ctx.beginPath()
                ctx.moveTo(px, py)
                first = false
              } else {
                ctx.lineTo(px, py)
              }
            } else {
              if (!first) {
                ctx.stroke()
              }
              first = true
            }
          }
        } else {
          const p = projectSphere(coord[0], coord[1], cos_angle, sin_angle, cos_tilt, sin_tilt)
          
          if (p.visible) {
            const px = cx + p.x * scale
            const py = cy - p.y * scale
            ctx.beginPath()
            ctx.moveTo(px, py)
            first = false
          }
        }
      }
      
      if (!first) {
        ctx.stroke()
      }
    }
  }
  private value_to_custom_bin_color(value: number): string | null {
    const bins = this.model.custom_bins
    const colors = this.model.custom_bin_colors
  
    if (!bins || bins.length < 2 || !colors || colors.length === 0) {
      return null
    }
  
    for (let i = 0; i < bins.length - 1; i++) {
      if (value >= bins[i] && value < bins[i + 1]) {
        return colors[i] ?? null
      }
    }
  
    // Edge case: value == last bin edge
    if (value === bins[bins.length - 1]) {
      return colors[colors.length - 1] ?? null
    }
  
    return null
  }
  
  private draw_bars(cos_angle: number, sin_angle: number, cos_tilt: number, 
                   sin_tilt: number, scale: number, cx: number, cy: number): void {
    if (!this.ctx || !this.model.bar_data.length) return
    const ctx = this.ctx
    
    const sorted_bars = this.model.bar_data.map((bar: Bar) => {
      const p = projectSphere(bar.lon, bar.lat, cos_angle, sin_angle, cos_tilt, sin_tilt)
      return {...bar, ...p}
    }).filter((b: any) => b.visible).sort((a: any, b: any) => a.depth - b.depth)
    
    for (const bar of sorted_bars) {
      const px = cx + bar.x * scale
      const py = cy - bar.y * scale
      const bar_width = (bar.width || 2) * this.model.zoom
      const bar_height = bar.height * 0.2 * this.model.zoom
      const color = bar.color || this.model.bar_color
      
      ctx.fillStyle = color
      ctx.fillRect(px - bar_width / 2, py - bar_height, bar_width, bar_height)
      
      if (bar.border_width && bar.border_width > 0) {
        ctx.strokeStyle = bar.border_color || '#000000'
        ctx.lineWidth = bar.border_width
        ctx.strokeRect(px - bar_width / 2, py - bar_height, bar_width, bar_height)
      }
    }
  }

  private draw_trajectories(cos_angle: number, sin_angle: number, cos_tilt: number, 
                           sin_tilt: number, scale: number, cx: number, cy: number): void {
    if (!this.ctx || !this.model.trajectory_data.length) return
    const ctx = this.ctx
    
    for (const traj of this.model.trajectory_data as Trajectory[]) {
      const color = traj.color || this.model.trajectory_color
      const width = traj.width || 2
      const show_points = traj.show_points ?? false
      const point_size = traj.point_size || 3
      const point_color = traj.point_color || color
      
      const all_segments: Array<Array<{x: number, y: number, depth: number}>> = []
      
      for (let i = 0; i < traj.coords.length - 1; i++) {
        const from_coord = traj.coords[i]
        const to_coord = traj.coords[i + 1]
        
        const segment_points: Array<{x: number, y: number, depth: number}> = []
        const num_steps = 50
        
        for (let step = 0; step <= num_steps; step++) {
          const t = step / num_steps
          const lat = from_coord.lat + t * (to_coord.lat - from_coord.lat)
          const lon = from_coord.lon + t * (to_coord.lon - from_coord.lon)
          const total_altitude = from_coord.altitude + t * (to_coord.altitude - from_coord.altitude)

          const lat_rad = lat * Math.PI / 180
          const lon_rad = -lon * Math.PI / 180
          const altitude_factor = 1 + total_altitude * 0.0008

          const x = altitude_factor * Math.cos(lat_rad) * Math.cos(lon_rad)
          const y = altitude_factor * Math.cos(lat_rad) * Math.sin(lon_rad)
          const z = altitude_factor * Math.sin(lat_rad)

          const x_rot = x * cos_angle - y * sin_angle
          const y_rot = x * sin_angle + y * cos_angle

          const y_tilt = y_rot * cos_tilt - z * sin_tilt
          const z_tilt = y_rot * sin_tilt + z * cos_tilt

          segment_points.push({
            x: cx + x_rot * scale,
            y: cy - z_tilt * scale,
            depth: y_tilt
          })
        }

        all_segments.push(segment_points)
      }

      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      for (const segment of all_segments) {
        for (let i = 0; i < segment.length - 1; i++) {
          const p0 = segment[i]
          const p1 = segment[i + 1]
          const avg_depth = (p0.depth + p1.depth) / 2

          let alpha: number
          if (avg_depth > 0.1) {
            alpha = 1.0
          } else if (avg_depth < -0.3) {
            alpha = 0.08
          } else {
            const t = (avg_depth - (-0.3)) / (0.1 - (-0.3))
            alpha = 0.08 + (1.0 - 0.08) * (t * t)
          }

          ctx.globalAlpha = alpha
          ctx.strokeStyle = color
          ctx.lineWidth = width
          ctx.beginPath()
          ctx.moveTo(p0.x, p0.y)
          ctx.lineTo(p1.x, p1.y)
          ctx.stroke()
        }
      }

      if (show_points) {
        for (const coord of traj.coords) {
          const lat_rad = coord.lat * Math.PI / 180
          const lon_rad = -coord.lon * Math.PI / 180
          const altitude_factor = 1.0 + coord.altitude * 0.0008

          const x = altitude_factor * Math.cos(lat_rad) * Math.cos(lon_rad)
          const y = altitude_factor * Math.cos(lat_rad) * Math.sin(lon_rad)
          const z = altitude_factor * Math.sin(lat_rad)

          const x_rot = x * cos_angle - y * sin_angle
          const y_rot = x * sin_angle + y * cos_angle
          const y_tilt = y_rot * cos_tilt - z * sin_tilt
          const z_tilt = y_rot * sin_tilt + z * cos_tilt

          let pt_alpha: number
          if (y_tilt > 0.1) {
            pt_alpha = 1.0
          } else if (y_tilt < -0.3) {
            pt_alpha = 0.08
          } else {
            const t = (y_tilt - (-0.3)) / (0.1 - (-0.3))
            pt_alpha = 0.08 + (1.0 - 0.08) * (t * t)
          }

          const screen_x = cx + x_rot * scale
          const screen_y = cy - z_tilt * scale

          ctx.globalAlpha = pt_alpha
          ctx.beginPath()
          ctx.arc(screen_x, screen_y, point_size, 0, 2 * Math.PI)
          ctx.fillStyle = point_color
          ctx.fill()
        }
      }

      ctx.globalAlpha = 1.0
    }
  }

  private interpolate_great_circle(lon1: number, lat1: number, lon2: number, lat2: number, segments: number): Array<[number, number]> {
    const lat1_rad = lat1 * Math.PI / 180
    const lon1_rad = lon1 * Math.PI / 180
    const lat2_rad = lat2 * Math.PI / 180
    const lon2_rad = lon2 * Math.PI / 180
    
    const x1 = Math.cos(lat1_rad) * Math.cos(lon1_rad)
    const y1 = Math.cos(lat1_rad) * Math.sin(lon1_rad)
    const z1 = Math.sin(lat1_rad)
    
    const x2 = Math.cos(lat2_rad) * Math.cos(lon2_rad)
    const y2 = Math.cos(lat2_rad) * Math.sin(lon2_rad)
    const z2 = Math.sin(lat2_rad)
    
    const dot = x1 * x2 + y1 * y2 + z1 * z2
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)))
    
    const result: Array<[number, number]> = []
    
    for (let i = 0; i <= segments; i++) {
      const f = i / segments
      
      if (angle < 0.001) {
        result.push([
          lon1 + (lon2 - lon1) * f,
          lat1 + (lat2 - lat1) * f
        ])
      } else {
        const sin_angle = Math.sin(angle)
        const a = Math.sin((1 - f) * angle) / sin_angle
        const b = Math.sin(f * angle) / sin_angle
        
        const x = a * x1 + b * x2
        const y = a * y1 + b * y2
        const z = a * z1 + b * z2
        
        const lat = Math.asin(Math.max(-1, Math.min(1, z))) * 180 / Math.PI
        const lon = Math.atan2(y, x) * 180 / Math.PI
        
        result.push([lon, lat])
      }
    }
    
    return result
  }

  private calculate_lighting(lon: number, lat: number, light_x: number, light_y: number, light_z: number): number {
    const lon_rad = lon * Math.PI / 180
    const lat_rad = lat * Math.PI / 180
    
    const normal_x = Math.cos(lat_rad) * Math.cos(lon_rad)
    const normal_y = Math.cos(lat_rad) * Math.sin(lon_rad)
    const normal_z = Math.sin(lat_rad)
    
    const dot = normal_x * light_x + normal_y * light_y + normal_z * light_z
    
    const diffuse = Math.max(0, dot) * this.model.light_intensity
    const lighting = this.model.ambient_light + diffuse
    
    return Math.min(1, lighting)
  }

  private apply_lighting(color: string, lighting_factor: number): string {
    const r = parseInt(color.slice(1, 3), 16)
    const g = parseInt(color.slice(3, 5), 16)
    const b = parseInt(color.slice(5, 7), 16)
    
    const new_r = Math.floor(r * lighting_factor)
    const new_g = Math.floor(g * lighting_factor)
    const new_b = Math.floor(b * lighting_factor)
    
    return `#${new_r.toString(16).padStart(2, '0')}${new_g.toString(16).padStart(2, '0')}${new_b.toString(16).padStart(2, '0')}`
  }

  private update_hover(): void {
    if (!this.ctx) return
    
    const width = this.model.width ?? 1000
    const height = this.model.height ?? 600
    const scale = (Math.min(width, height) / 2) * 0.85 * this.model.zoom
    const cx = width / 2
    const cy = height / 2
    const angle_rad = -this.model.rotation * Math.PI / 180
    const tilt_rad = this.model.tilt * Math.PI / 180
    const cos_angle = Math.cos(angle_rad)
    const sin_angle = Math.sin(angle_rad)
    const cos_tilt = Math.cos(tilt_rad)
    const sin_tilt = Math.sin(tilt_rad)
    
    let found_feature = null
    let found_index = -1
    
    // Check bars first
    for (const bar of this.model.bar_data as Bar[]) {
      const screen_pos = this.get_screen_coords(bar.lon, bar.lat)
      if (screen_pos) {
        const bar_width = bar.width || 2
        const dist_x = Math.abs(this.mouse_x - screen_pos.x)
        const dist_y = this.mouse_y - screen_pos.y
        
        if (dist_x < bar_width && dist_y > -bar.height * 0.2 && dist_y < 5) {
          this.tooltip_el!.innerHTML = bar.label || `Bar: ${bar.height.toFixed(2)}`
          this.tooltip_el!.style.display = 'block'
          this.tooltip_el!.style.left = `${this.mouse_x + 15}px`
          this.tooltip_el!.style.top = `${this.mouse_y - 30}px`
          return
        }
      }
    }
    
    // Check choropleth features
    for (let idx = 0; idx < this.model.choropleth_data.features.length; idx++) {
      const feature = this.model.choropleth_data.features[idx]
      if (this.is_point_in_feature(this.mouse_x, this.mouse_y, feature, cos_angle, sin_angle, cos_tilt, sin_tilt, scale, cx, cy)) {
        found_feature = feature
        found_index = idx
        break
      }
    }
    
    // Update hovered feature
    if (found_index !== this.hovered_feature) {
      this.hovered_feature = found_index
      this.render_map()
    }
    
    // Update tooltip
    if (found_feature) {
      const name = found_feature.properties.name || found_feature.properties.NAME || 'Unknown'
      const value = found_feature.properties[this.model.choropleth_value_field]
      
      let tooltip_html = `<strong>${name}</strong>`
      if (value !== null && value !== undefined && !isNaN(value)) {
        tooltip_html += `<br>${this.model.choropleth_value_field}: ${value.toFixed(2)}`
      }
      
      this.tooltip_el!.innerHTML = tooltip_html
      this.tooltip_el!.style.display = 'block'
      this.tooltip_el!.style.left = `${this.mouse_x + 15}px`
      this.tooltip_el!.style.top = `${this.mouse_y - 30}px`
    } else {
      // Check scatter points
      for (const point of this.model.scatter_data as ScatterPoint[]) {
        const screen_pos = this.get_screen_coords(point.lon, point.lat)
        if (screen_pos) {
          const dist = Math.sqrt((this.mouse_x - screen_pos.x) ** 2 + (this.mouse_y - screen_pos.y) ** 2)
          if (dist < (point.size || 5) + 3) {
            this.tooltip_el!.innerHTML = point.label || `(${point.lon.toFixed(2)}, ${point.lat.toFixed(2)})`
            this.tooltip_el!.style.display = 'block'
            this.tooltip_el!.style.left = `${this.mouse_x + 15}px`
            this.tooltip_el!.style.top = `${this.mouse_y - 30}px`
            return
          }
        }
      }
      this.tooltip_el!.style.display = 'none'
    }
  }

  private is_point_in_feature(px: number, py: number, feature: any, cos_angle: number, sin_angle: number,
                              cos_tilt: number, sin_tilt: number, scale: number, cx: number, cy: number): boolean {
    if (!this.ctx) return false
    const coords = feature.geometry.coordinates
    
    const check_ring = (ring: any[]): boolean => {
      const path = new Path2D()
      let first = true
      let visible_count = 0
      
      for (const coord of ring) {
        const p = projectSphere(coord[0], coord[1], cos_angle, sin_angle, cos_tilt, sin_tilt)
        if (p.visible) {
          const screen_x = cx + p.x * scale
          const screen_y = cy - p.y * scale
          if (first) {
            path.moveTo(screen_x, screen_y)
            first = false
          } else {
            path.lineTo(screen_x, screen_y)
          }
          visible_count++
        }
      }
      
      if (visible_count > 2) {
        path.closePath()
        return this.ctx!.isPointInPath(path, px, py)
      }
      return false
    }
    
    if (feature.geometry.type === 'Polygon') {
      for (const ring of coords) {
        if (check_ring(ring)) return true
      }
    } else if (feature.geometry.type === 'MultiPolygon') {
      for (const polygon of coords) {
        for (const ring of polygon) {
          if (check_ring(ring)) return true
        }
      }
    }
    
    return false
  }

  private get_screen_coords(lon: number, lat: number): {x: number, y: number} | null {
    const width = this.model.width ?? 1000
    const height = this.model.height ?? 600
    const angle_rad = -this.model.rotation * Math.PI / 180
    const tilt_rad = this.model.tilt * Math.PI / 180
    const zoom = this.model.zoom
    const scale = (Math.min(width, height) / 2) * 0.85 * zoom
    const cx = width / 2
    const cy = height / 2
    const cos_angle = Math.cos(angle_rad)
    const sin_angle = Math.sin(angle_rad)
    const cos_tilt = Math.cos(tilt_rad)
    const sin_tilt = Math.sin(tilt_rad)
    const p = projectSphere(lon, lat, cos_angle, sin_angle, cos_tilt, sin_tilt)
    return p.visible ? { x: cx + p.x * scale, y: cy - p.y * scale } : null
  }

  private start_autorotation(): void {
    if (this.animation_id !== undefined) return
    const animate = () => {
      if (!this.model.autorotate || this.is_dragging) return
      this.model.rotation = (this.model.rotation + this.model.rotation_speed * 0.3) % 360
      this.animation_id = requestAnimationFrame(animate)
    }
    animate()
  }

  private stop_autorotation(): void {
    if (this.animation_id !== undefined) {
      cancelAnimationFrame(this.animation_id)
      this.animation_id = undefined
    }
  }

  override remove(): void {
    this.stop_autorotation()
    if (this.rotation_resume_timeout) clearTimeout(this.rotation_resume_timeout)
    super.remove()
  }
}

export namespace ChoroplethSphere {
  export type Attrs = p.AttrsOf<Props>
  export type Props = LayoutDOM.Props & {
    projection: p.Property<string>
    rotation: p.Property<number>
    tilt: p.Property<number>
    zoom: p.Property<number>
    background_color: p.Property<string>
    ocean_color: p.Property<string>
    land_color: p.Property<string>
    border_color: p.Property<string>
    border_width: p.Property<number>
    hover_border_color: p.Property<string>
    hover_border_width: p.Property<number>
    show_coastlines: p.Property<boolean>
    coastline_color: p.Property<string>
    coastline_width: p.Property<number>
    coast_lons: p.Property<any[]>
    coast_lats: p.Property<any[]>
    choropleth_data: p.Property<any>
    choropleth_value_field: p.Property<string>
    choropleth_palette: p.Property<string>
    choropleth_vmin: p.Property<number>
    choropleth_vmax: p.Property<number>
    scatter_data: p.Property<any[]>
    scatter_color: p.Property<string>
    line_data: p.Property<any[]>
    line_color: p.Property<string>
    bar_data: p.Property<any[]>
    bar_color: p.Property<string>
    trajectory_data: p.Property<any[]>
    trajectory_color: p.Property<string>
    show_colorbar: p.Property<boolean>
    colorbar_title: p.Property<string>
    colorbar_text_color: p.Property<string>
    enable_hover: p.Property<boolean>
    autorotate: p.Property<boolean>
    rotation_speed: p.Property<number>
    enable_lighting: p.Property<boolean>
    light_azimuth: p.Property<number>
    light_elevation: p.Property<number>
    light_intensity: p.Property<number>
    ambient_light: p.Property<number>
    custom_bins: p.Property<number[]>
    custom_bin_colors: p.Property<string[]>
    custom_bin_labels: p.Property<string[]>
  }
}

export interface ChoroplethSphere extends ChoroplethSphere.Attrs {}

export class ChoroplethSphere extends LayoutDOM {
  declare properties: ChoroplethSphere.Props
  declare __view_type__: ChoroplethSphereView

  constructor(attrs?: Partial<ChoroplethSphere.Attrs>) {
    super(attrs)
  }

  static {
    this.prototype.default_view = ChoroplethSphereView
    this.define<ChoroplethSphere.Props>(({Any, Bool, Float, List, String}) => ({
      projection: [ String, 'sphere' ],
      rotation: [ Float, 0 ],
      tilt: [ Float, 0 ],
      zoom: [ Float, 1.0 ],
      background_color: [ String, '#1a1a1a' ],
      ocean_color: [ String, '#a8d5f5' ],
      land_color: [ String, '#f5deb3' ],
      border_color: [ String, '#000000' ],
      border_width: [ Float, 0.5 ],
      hover_border_color: [ String, '#ff6600' ],
      hover_border_width: [ Float, 2.5 ],
      show_coastlines: [ Bool, false ],
      coastline_color: [ String, '#000000' ],
      coastline_width: [ Float, 1.0 ],
      coast_lons: [ List(Any), [] ],
      coast_lats: [ List(Any), [] ],
      choropleth_data: [ Any, {features: []} ],
      choropleth_value_field: [ String, 'value' ],
      choropleth_palette: [ String, 'YlOrBr' ],
      choropleth_vmin: [ Float, NaN ],
      choropleth_vmax: [ Float, NaN ],
      scatter_data: [ List(Any), [] ],
      scatter_color: [ String, '#ff0000' ],
      line_data: [ List(Any), [] ],
      line_color: [ String, '#0000ff' ],
      bar_data: [ List(Any), [] ],
      bar_color: [ String, '#00ff00' ],
      trajectory_data: [ List(Any), [] ],
      trajectory_color: [ String, '#ff00ff' ],
      show_colorbar: [ Bool, true ],
      colorbar_title: [ String, 'Value' ],
      colorbar_text_color: [ String, '#ffffff' ],
      enable_hover: [ Bool, true ],
      autorotate: [ Bool, false ],
      rotation_speed: [ Float, 1.0 ],
      enable_lighting: [ Bool, false ],
      light_azimuth: [ Float, -45 ],
      light_elevation: [ Float, 45 ],
      light_intensity: [ Float, 0.8 ],
      ambient_light: [ Float, 0.3 ],
      custom_bins: [ List(Float), [] ],
      custom_bin_colors: [ List(String), [] ],
      custom_bin_labels: [ List(String), [] ],
    }))
  }
}