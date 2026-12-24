from prep import *
extra=[1,3,39,44,47,49,50,134,210,211,217,220,224,232,364,365,366,367,377,379,381,433,435,438,449,511,655,673,674,675,676,677,731,734,335,336,338,339,340,342,620,621,624,626,627,628,669,671,679,680]
for i in extra:
 if i not in poses:
  try:poses[i]=crop(i)
  except Exception as e:print(i,e)
np.save('poses.npy',poses)
print(len(poses))
