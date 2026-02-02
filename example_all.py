from choropleth_sphere_py import ChoroplethSphere
from bokeh.plotting import show, output_file
from bokeh.plotting import show, output_file
import requests
import random
import json
# Load world countries GeoJSON
url = "https://raw.githubusercontent.com/python-visualization/folium/master/examples/data/world-countries.json"
world_geo = requests.get(url).json()

# Population data (2022, from World Bank)
population_data = {
    "United States of America": 333287557,
    "China": 1412175000,
    "India": 1417173173,
    "Indonesia": 275501339,
    "Pakistan": 235824862,
    "Brazil": 215313498,
    "Nigeria": 218541212,
    "Bangladesh": 171186372,
    "Russia": 144236933,
    "Mexico": 127504125,
    "Japan": 125124989,
    "Ethiopia": 123379924,
    "Philippines": 115559009,
    "Egypt": 110990103,
    "Vietnam": 98186856,
    "Dem. Rep. Congo": 99010212,
    "Turkey": 84979913,
    "Iran": 88550570,
    "Germany": 83797985,
    "Thailand": 71697030,
    "United Kingdom": 66971395,
    "France": 67971311,
    "Italy": 58940425,
    "Tanzania": 65497748,
    "South Africa": 59893885,
    "Myanmar": 54179306,
    "Kenya": 54027487,
    "South Korea": 51628117,
    "Colombia": 51874024,
    "Spain": 47778340,
    "Argentina": 46234830,
    "Algeria": 44903225,
    "Sudan": 46874204,
    "Ukraine": 38000000,
    "Uganda": 47249585,
    "Iraq": 44496122,
    "Canada": 38929902,
    "Poland": 36821749,
    "Morocco": 37457971,
    "Saudi Arabia": 36408820,
    "Afghanistan": 41128771,
    "Peru": 34049588,
    "Angola": 35588987,
    "Malaysia": 33938221,
    "Mozambique": 32969518,
    "Ghana": 33475870,
    "Yemen": 33696614,
    "Nepal": 30547580,
    "Venezuela": 28301696,
    "Madagascar": 29611714,
    "Australia": 26005540,
    "North Korea": 26069416,
    "Cameroon": 27914536,
    "Côte d'Ivoire": 28160542,
    "Niger": 26207977,
    "Sri Lanka": 22181000,
    "Burkina Faso": 22673762,
    "Mali": 22593590,
    "Chile": 19603733,
    "Malawi": 20405317,
    "Zambia": 20017675,
    "Romania": 19047009,
    "Somalia": 17597511,
    "Senegal": 17316449,
    "Netherlands": 17700982,
    "Ecuador": 18001000,
    "Guatemala": 17357886,
    "Chad": 17723315,
    "Cambodia": 16767842,
    "Zimbabwe": 16320537,
    "Guinea": 13859341,
    "Rwanda": 13776698,
    "Benin": 13352864,
    "Burundi": 12889576,
    "Tunisia": 12356117,
    "Bolivia": 12224110,
    "Belgium": 11685814,
    "Haiti": 11584996,
    "Cuba": 11212191,
    "South Sudan": 10913164,
    "Dominican Republic": 11228821,
    "Czech Republic": 10672118,
    "Greece": 10426919,
    "Jordan": 11285869,
    "Portugal": 10409704,
    "Azerbaijan": 10141756,
    "Sweden": 10486941,
    "Honduras": 10432860,
    "United Arab Emirates": 9441129,
    "Hungary": 9643048,
    "Belarus": 9228071,
    "Tajikistan": 9952787,
    "Austria": 9041851,
    "Papua New Guinea": 10142619,
    "Serbia": 6664449,
    "Israel": 9557500,
    "Switzerland": 8775760,
    "Togo": 8848699,
    "Sierra Leone": 8605718,
    "Hong Kong": 7346100,
    "Laos": 7529475,
    "Paraguay": 6780744,
    "Bulgaria": 6465097,
    "Libya": 6812341,
    "Lebanon": 5489739,
    "Nicaragua": 6948392,
    "Kyrgyzstan": 6974900,
    "El Salvador": 6336392,
    "Turkmenistan": 6430770,
    "Singapore": 5637022,
    "Denmark": 5903037,
    "Finland": 5556106,
    "Congo": 5970424,
    "Slovakia": 5431752,
    "Norway": 5457127,
    "Oman": 4576298,
    "Costa Rica": 5180829,
    "Liberia": 5302681,
    "Ireland": 5127170,
    "Central African Republic": 5579144,
    "New Zealand": 5124100,
    "Mauritania": 4736139,
    "Panama": 4408581,
    "Kuwait": 4268873,
    "Croatia": 3855600,
    "Moldova": 2538894,
    "Georgia": 3712502,
    "Eritrea": 3684032,
    "Uruguay": 3422794,
    "Bosnia and Herzegovina": 3233526,
    "Mongolia": 3398366,
    "Armenia": 2780469,
    "Jamaica": 2827377,
    "Qatar": 2695122,
    "Albania": 2777689,
    "Puerto Rico": 3221789,
    "Lithuania": 2831639,
    "Namibia": 2567012,
    "Gambia": 2705992,
    "Botswana": 2630296,
    "Gabon": 2388992,
    "Lesotho": 2305825,
    "Macedonia": 2057679,
    "Slovenia": 2111986,
    "Guinea-Bissau": 2105566,
    "Latvia": 1879383,
    "Bahrain": 1472233,
    "Equatorial Guinea": 1674908,
    "Trinidad and Tobago": 1531044,
    "Estonia": 1348840,
    "Timor-Leste": 1341296,
    "Mauritius": 1262523,
    "Cyprus": 1251488,
    "Eswatini": 1201670,
    "Djibouti": 1120849,
    "Fiji": 929766,
    "Reunion": 901000,
    "Comoros": 836774,
    "Guyana": 808726,
    "Bhutan": 782455,
    "Solomon Islands": 724273,
    "Macao": 695168,
    "Montenegro": 617213,
    "Luxembourg": 653103,
    "Suriname": 618040,
    "Cabo Verde": 593149,
    "Maldives": 523787,
    "Malta": 531113,
    "Brunei": 449002,
    "Belize": 405272,
    "Bahamas": 409984,
    "Iceland": 382003,
    "Vanuatu": 326740,
    "Barbados": 281635,
    "Sao Tome and Principe": 227380,
    "Samoa": 222382,
    "Saint Lucia": 179857,
    "Kiribati": 131232,
    "Micronesia": 114164,
    "Grenada": 125438,
    "Saint Vincent and the Grenadines": 103948,
    "Aruba": 106445,
    "Tonga": 106858,
    "Seychelles": 119878,
    "Antigua and Barbuda": 93763,
    "Andorra": 79824,
    "Dominica": 72737,
    "Cayman Islands": 68706,
    "Bermuda": 63532,
    "Marshall Islands": 41569,
    "Northern Mariana Islands": 49551,
    "Greenland": 56661,
    "American Samoa": 44273,
    "Saint Kitts and Nevis": 47657,
    "Faroe Islands": 53090,
    "Sint Maarten": 42848,
    "Monaco": 36469,
    "Turks and Caicos Islands": 45703,
    "Saint Martin": 31791,
    "Liechtenstein": 39327,
    "San Marino": 33660,
    "Gibraltar": 32649,
    "British Virgin Islands": 31305,
    "Palau": 18055,
    "Nauru": 12668,
    "Tuvalu": 11312,
    "Kazakhstan": 18460000,
    "Kosovo": 18000
}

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

# Scatter points (cities)
scatter_data = [
    {"lon": lon, "lat": lat, "size": random.randint(2, 42), 
        "color": "#ffff00", "label": f"City at ({lon:.0f}, {lat:.0f})"}
    for lon, lat in [(-74, 41), (0, 51), (139, 36), (151, -34), (-99, 19)]
]

# Lines (trade routes)
line_data = [
    {"coords": [[-74, 41], [0, 51]], "color": "#00ff00", "width": 2},
    {"coords": [[0, 51], [139, 36]], "color": "#00ffff", "width": 2},
]

# Bars (economic data)
bar_data = [
    {"lon": -4, "lat": 41, "height": 420, "width": 4, "color": "#ff6b6b"},
    {"lon": 0, "lat": 51, "height": 300, "width": 4, "color": "#4ecdc4"},
    {"lon": 19, "lat": 36, "height": 650, "width": 4, "color": "#ffe66d"},
]

# Trajectories (flight paths)
trajectories = [
    {
        "coords": [
            {"lon": -74, "lat": 41, "altitude": 0},
            {"lon": -37, "lat": 46, "altitude": 11000},
            {"lon": 0, "lat": 51, "altitude": 0},
        ],
        "color": "#ff00ff",
        "width": 2,
        "show_points": True,
        "point_size": 4,
    }
]

sphere = ChoroplethSphere(
    # Choropleth
    choropleth_data=geojson,
    choropleth_value_field="value",
    choropleth_palette="Spectral",

    # Coastlines
    show_coastlines=True,
    coastline_color="#ffffff",
    coastline_width=0.8,

    # Overlays
    scatter_data=scatter_data,
    line_data=line_data,
    bar_data=bar_data,
    trajectory_data=trajectories,
    # Colors
    background_color="#000000",
    ocean_color="#0a1128",
    land_color="#1a1a2e",
    border_color="#333333",
    border_width=0.3,
    hover_border_color="#ffaa00",
    hover_border_width=2.5,
    # Lighting
    enable_lighting=True,
    light_azimuth=-30,
    light_elevation=40,
    light_intensity=0.7,
    ambient_light=0.3,
    # Display
    width=1400,
    height=800,
    colorbar_title="Combined Data",
    enable_hover=True,
    autorotate=True,
    rotation_speed=0.4,
    custom_bins=[0.0, 5_000_000.0, 100_000_000.0, 200_000_000.0, 500_000_000.0, 1_500_000_000.0],

)

show(sphere)