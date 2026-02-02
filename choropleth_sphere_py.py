# from bokeh.core.properties import Float, String, Bool, Any, List, Dict, Int
# from bokeh.models import LayoutDOM

# class ChoroplethSphere(LayoutDOM):
#     """
#     Enhanced ChoroplethSphere with improved coastline rendering, lighting, and new overlay features.
    
#     NEW FEATURES from gridded_sphere:
#     - Bar charts (3D bars at geographic locations)
#     - Trajectory lines (flight paths, satellite orbits with altitude)
#     - Lighting effects (directional and ambient lighting)
#     - Improved coastline rendering (no more cut-off edges during rotation)
    
#     EXISTING FEATURES:
#     - Separate background_color (space) from ocean_color (sphere surface)
#     - Land mask layer showing all countries in land_color
#     - Choropleth layer on top with colored countries based on data
#     - Discrete colorbar (8 bins)
#     - Hover highlighting with customizable border
#     - Tooltip showing country name and value
#     - Autorotation with pause on drag
#     - Scatter points and line overlays
#     """
    
#     __implementation__ = "choropleth_sphere.ts"
    
#     # View controls
#     projection = String("sphere")
#     rotation = Float(0)
#     tilt = Float(0)
#     zoom = Float(1.0)
    
#     # Colors - separated background from sphere colors
#     background_color = String("#1a1a1a")  # Space/void background
#     ocean_color = String("#a8d5f5")       # Sphere ocean surface
#     land_color = String("#f5deb3")        # Default land color (wheat/beige)
    
#     # Borders
#     border_color = String("#000000")
#     border_width = Float(0.5)
#     hover_border_color = String("#ff6600")  # Orange highlight on hover
#     hover_border_width = Float(2.5)
    
#     # Optional coastlines
#     show_coastlines = Bool(False)  # Usually not needed with choropleths
#     coastline_color = String("#000000")
#     coastline_width = Float(1.0)
#     coast_lons = List(Any, default=[])
#     coast_lats = List(Any, default=[])
    
#     # Choropleth data
#     choropleth_data = Dict(Any, Any, default={"features": []})
#     choropleth_value_field = String("value")
#     choropleth_palette = String("YlOrBr")
#     choropleth_vmin = Float(float('nan'))
#     choropleth_vmax = Float(float('nan'))
    
#     # Scatter and line overlays
#     scatter_data = List(Any, default=[])
#     scatter_color = String("#ff0000")
#     line_data = List(Any, default=[])
#     line_color = String("#0000ff")
    
#     # NEW: Bar chart overlays
#     bar_data = List(Any, default=[])
#     bar_color = String("#00ff00")
    
#     # NEW: Trajectory overlays (flight paths, satellite orbits)
#     trajectory_data = List(Any, default=[])
#     trajectory_color = String("#ff00ff")
    
#     # Colorbar - discrete bins
#     show_colorbar = Bool(True)
#     colorbar_title = String("Value")
#     colorbar_text_color = String("#ffffff")
    
#     # Interaction
#     enable_hover = Bool(True)
#     autorotate = Bool(False)
#     rotation_speed = Float(1.0)  # degrees per frame
    
#     # NEW: Lighting effects
#     enable_lighting = Bool(False)
#     light_azimuth = Float(-45.0)      # Azimuth angle of light source (degrees)
#     light_elevation = Float(45.0)     # Elevation angle of light source (degrees)
#     light_intensity = Float(0.8)      # Intensity of directional light (0-1)
#     ambient_light = Float(0.3)        # Ambient light level (0-1)








from bokeh.core.properties import Float, String, Bool, Any, List, Dict, Int
from bokeh.models import LayoutDOM

class ChoroplethSphere(LayoutDOM):
    """
    Enhanced ChoroplethSphere with improved coastline rendering, lighting, and new overlay features.
    
    NEW FEATURES:
    - Custom colorbar bins, colors, and labels
    - Colorbar now shows larger values on top (reversed from bottom-up to top-down)
    - Bar charts (3D bars at geographic locations)
    - Trajectory lines (flight paths, satellite orbits with altitude)
    - Lighting effects (directional and ambient lighting)
    - Improved coastline rendering (no more cut-off edges during rotation)
    
    EXISTING FEATURES:
    - Separate background_color (space) from ocean_color (sphere surface)
    - Land mask layer showing all countries in land_color
    - Choropleth layer on top with colored countries based on data
    - Discrete colorbar (8 bins by default, customizable)
    - Hover highlighting with customizable border
    - Tooltip showing country name and value
    - Autorotation with pause on drag
    - Scatter points and line overlays
    """
    
    __implementation__ = "choropleth_sphere.ts"
    
    # View controls
    projection = String("sphere")
    rotation = Float(0)
    tilt = Float(0)
    zoom = Float(1.0)
    
    # Colors - separated background from sphere colors
    background_color = String("#1a1a1a")  # Space/void background
    ocean_color = String("#a8d5f5")       # Sphere ocean surface
    land_color = String("#f5deb3")        # Default land color (wheat/beige)
    
    # Borders
    border_color = String("#000000")
    border_width = Float(0.5)
    hover_border_color = String("#ff6600")  # Orange highlight on hover
    hover_border_width = Float(2.5)
    
    # Optional coastlines
    show_coastlines = Bool(False)  # Usually not needed with choropleths
    coastline_color = String("#000000")
    coastline_width = Float(1.0)
    coast_lons = List(Any, default=[])
    coast_lats = List(Any, default=[])
    
    # Choropleth data
    choropleth_data = Dict(Any, Any, default={"features": []})
    choropleth_value_field = String("value")
    choropleth_palette = String("YlOrBr")
    choropleth_vmin = Float(float('nan'))
    choropleth_vmax = Float(float('nan'))
    
    # Scatter and line overlays
    scatter_data = List(Any, default=[])
    scatter_color = String("#ff0000")
    line_data = List(Any, default=[])
    line_color = String("#0000ff")
    
    # Bar chart overlays
    bar_data = List(Any, default=[])
    bar_color = String("#00ff00")
    
    # Trajectory overlays (flight paths, satellite orbits)
    trajectory_data = List(Any, default=[])
    trajectory_color = String("#ff00ff")
    
    # Colorbar - discrete bins
    show_colorbar = Bool(True)
    colorbar_title = String("Value")
    colorbar_text_color = String("#ffffff")
    
    # NEW: Custom colorbar bins (optional)
    # If provided, these override auto-generated bins
    custom_bins = List(Float, default=[])           # Bin edges (e.g., [0, 10, 20, 30, 40])
    custom_bin_colors = List(String, default=[])    # Colors for each bin (optional, uses palette if not provided)
    custom_bin_labels = List(String, default=[])    # Labels for bin edges (optional, uses values if not provided)
    
    # Interaction
    enable_hover = Bool(True)
    autorotate = Bool(False)
    rotation_speed = Float(1.0)  # degrees per frame
    
    # Lighting effects
    enable_lighting = Bool(False)
    light_azimuth = Float(-45.0)      # Azimuth angle of light source (degrees)
    light_elevation = Float(45.0)     # Elevation angle of light source (degrees)
    light_intensity = Float(0.8)      # Intensity of directional light (0-1)
    ambient_light = Float(0.3)        # Ambient light level (0-1)