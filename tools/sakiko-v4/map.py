import pycolmap as c,os,time

c.match_image_pairs('db.db',pairing_options=c.ImportedPairingOptions(match_list_path='pairs.txt',block_size=100))
os.makedirs('global',exist_ok=True)
o=c.GlobalPipelineOptions(num_threads=14,min_model_size=20)
o.mapper.global_positioning.use_gpu=False
o.mapper.track_required_tracks_per_view=450
r=c.global_mapping('db.db','imgs','global',o)
for x in r.values():print(x.summary())
