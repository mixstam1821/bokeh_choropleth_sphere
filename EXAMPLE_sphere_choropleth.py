import json
import random
from bokeh.plotting import output_file, show
from bokeh.layouts import column
from bokeh.models import CustomJS, Slider, Button
from bokeh.models import Div

from choropleth_sphere_py import ChoroplethSphere

def example():
    """Animate data over time with a time slider"""
    
    with open('countries_tiny.geojson', 'r') as f:
        geojson = json.load(f)
    
    # Create time series data (e.g., CO2 emissions 2000-2023)
    years = list(range(2000, 2024))
    
    # Initialize with first year
    for feature in geojson['features']:
        feature['properties']['emissions'] = random.uniform(0, 10000)
    
    # Create sphere
    sphere = ChoroplethSphere(
        choropleth_data=geojson,
        choropleth_value_field="emissions",
        choropleth_palette="RdYlGn",  # Red = high, Green = low
        background_color="#0a0a0a",
        ocean_color="#1e3a5f",
        land_color="#2d2d2d",
        width=1000,
        height=600,
        show_colorbar=True,
        colorbar_title="CO2 Emissions (Mt)",
        enable_hover=True,
        autorotate=True,
        rotation_speed=0.3
    )
    
    # Year slider
    year_slider = Slider(start=2000, end=2023, value=2000, step=1, title="Year")
    
    # Store all years data in CustomJS
    year_callback = CustomJS(args=dict(sphere=sphere), code="""
        // Simulate time series data
        const year = cb_obj.value;
        const features = sphere.choropleth_data.features;
        
        // Update each country's value based on year
        for (let i = 0; i < features.length; i++) {
            const base = Math.random() * 10000;
            const growth = (year - 2000) * 100;
            const noise = (Math.random() - 0.5) * 1000;
            features[i].properties.emissions = base + growth + noise;
        }
        
        // Trigger update
        sphere.choropleth_data = {...sphere.choropleth_data};
    """)
    
    year_slider.js_on_change('value', year_callback)
    
    # Play button for animation
    play_button = Button(label="▶ Play Animation", button_type="success")
    
    play_callback = CustomJS(args=dict(slider=year_slider, button=play_button), code="""
        if (button.label.startsWith("▶")) {
            button.label = "⏸ Pause";
            button.button_type = "warning";
            
            const interval = setInterval(function() {
                if (slider.value >= slider.end) {
                    slider.value = slider.start;
                } else {
                    slider.value += 1;
                }
                
                if (button.label.startsWith("▶")) {
                    clearInterval(interval);
                }
            }, 500);  // Update every 500ms
            
            // Store interval ID
            window.animationInterval = interval;
        } else {
            button.label = "▶ Play Animation";
            button.button_type = "success";
            clearInterval(window.animationInterval);
        }
    """)
    
    play_button.js_on_click(play_callback)
    
    # Info display
    year_display = Div(text=f"<h2 style='text-align: center;'>Year: 2000</h2>")
    
    display_callback = CustomJS(args=dict(div=year_display), code="""
        div.text = "<h2 style='text-align: center;'>Year: " + cb_obj.value + "</h2>";
    """)
    year_slider.js_on_change('value', display_callback)
    
    # Layout
    controls = column(
        Div(text="<h3>Time Series Animation</h3>"),
        year_display,
        year_slider,
        play_button
    )
    
    layout = column(sphere, controls)
    
    output_file("example.html")
    show(layout)
example()