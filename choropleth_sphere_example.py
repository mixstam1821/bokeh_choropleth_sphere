from choropleth_sphere_py import ChoroplethSphere
from bokeh.plotting import show, output_file
from bokeh.plotting import show, output_file
import requests
import json
# Load world countries GeoJSON
url = "https://raw.githubusercontent.com/python-visualization/folium/master/examples/data/world-countries.json"
world_geo = requests.get(url).json()
from population_data import population_data

# Name mapping for countries with different names in GeoJSON
name_mapping = {
    "United States of America": "United States of America",
    # "Russia": "Russian Federation",
    # "South Korea": "Korea, Republic of",
    # "North Korea": "Dem. Rep. Korea",
    "Serbia": "Republic of Serbia",
    "Dem. Rep. Congo": "Democratic Republic of the Congo",
    "Congo": "Republic of the Congo",
    "Côte d'Ivoire": "Ivory Coast",
    "Tanzania": "United Republic of Tanzania",
}

# Apply name mapping
mapped_data = {}
for key, value in population_data.items():
    mapped_key = name_mapping.get(key, key)
    mapped_data[mapped_key] = value



geojson = {
    "type": "FeatureCollection",
    "features": []
}

for feature in world_geo["features"]:
    name = feature["properties"].get("name")

    # match population
    if name in mapped_data:
        new_feature = {
            "type": "Feature",
            "geometry": feature["geometry"],   # KEEP LAND SHAPE
            "properties": {
                "name": name,
                "value": mapped_data[name]     # ADD DATA
            }
        }
        geojson["features"].append(new_feature)


sphere = ChoroplethSphere(
    choropleth_data=geojson,
    choropleth_value_field="value",
    ocean_color="#525252",
    land_color="#f5deb3",
    width=1000,
    height=600,
    choropleth_palette="terrain"
)

output_file("choropleth_sphere.html")
show(sphere)

sphere = ChoroplethSphere(
    choropleth_data=geojson,
    choropleth_value_field="value",
    ocean_color="#a3eaff",
    land_color="#f5deb3",
    width=1200,
    height=800,
    choropleth_palette="Greens"
)

show(sphere)









# ============================================================================
# EXAMPLE 3: Custom bins with custom colors
# ============================================================================
print("\nEXAMPLE 3: Custom bins with custom colors")

sphere3 = ChoroplethSphere(
    width=800,
    height=600,
    choropleth_data=geojson,
    choropleth_value_field="value",
    show_colorbar=True,
    colorbar_title="GDP per Capita ($)",
    
    # Define custom bins for GDP categories
    custom_bins=[0.0, 5_000_000.0, 100_000_000.0, 200_000_000.0, 500_000_000.0, 1_500_000_000.0],
    
    # Define custom colors for each bin (n colors for n bins)
    # Order: lowest bin first, highest bin last
    # The colorbar will REVERSE these to show highest on top
    custom_bin_colors=[
        "#d73027",  # Dark red - lowest GDP (0-5000)
        "#fc8d59",  # Orange-red (5000-15000)
        "#fee090",  # Light yellow (15000-30000)
        "#91cf60",  # Light green (30000-50000)
        "#1a9850",  # Dark green - highest GDP (50000-100000)
    ],
    
    # Custom labels will be auto-generated from bin edges if not provided
)

show(sphere3)


# ============================================================================
# EXAMPLE 4: Fully custom bins, colors, AND labels
# ============================================================================
print("\nEXAMPLE 4: Fully custom bins, colors, and labels")

sphere4 = ChoroplethSphere(
    width=800,
    height=600,
    choropleth_data=geojson,
    choropleth_value_field="value",
    show_colorbar=True,
    colorbar_title="Temperature (°C)",
    colorbar_text_color="#ffffff",
    background_color="#0a0a0a",
    
    # Custom temperature bins
    custom_bins=[0.0, 5_000_000.0, 100_000_000.0, 200_000_000.0, 500_000_000.0, 1_500_000_000.0],
    
    # Custom colors (n colors for n bins)
    custom_bin_colors=[
        "#2166ac",  # Dark blue - freezing (-40 to -20)
        "#67a9cf",  # Light blue (-20 to 0)
        "#d1e5f0",  # Very light blue (0 to 10)
        "#fddbc7",  # Light orange (10 to 20)
        "#ef8a62",  # Orange (20 to 30)
        "#b2182b",  # Dark red - very hot (30 to 40)
    ],
    
    # Custom labels (n+1 labels for n+1 bin edges)
    custom_bin_labels=[
        "-40°C",    # Bottom edge
        "-20°C",
        "0°C",
        "10°C",
        "20°C",
        "30°C",
        "40°C",     # Top edge
    ],
)

show(sphere4)

import random

def random_color():
    return "#{:02x}{:02x}{:02x}".format(
        random.randint(0, 255),
        random.randint(0, 255),
        random.randint(0, 255),
    )

scatter_data = [
    {
        "lon": random.uniform(-180, 180),
        "lat": random.uniform(-75, 75),   # avoid poles (better visuals)
        "size": random.randint(1, 20),
        "color": random_color(),
        "label": f"Point {i+1}"
    }
    for i in range(50)
]



sphere3 = ChoroplethSphere(
    width=800,
    height=600,
    choropleth_data=geojson,
    choropleth_value_field="value",
    show_colorbar=False,
    colorbar_title="GDP per Capita ($)",
    scatter_data=scatter_data,

    # Define custom bins for GDP categories
    custom_bins=[0.0,],
    enable_hover=False

)

show(sphere3)
