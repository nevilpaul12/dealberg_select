Dealberg Select is a platform where employees of an organization can come, visit, and check all the products. They can see what features and offers are available for users of that organization and they can order a particular product. This is the core concept of this platform. 

Now I will tell you the functional requirements of a user of this app, which are mainly what users can do:

- The users can log into the portal, view products, check his profile, order products, and check if there are any catalogs, which are mainly offers for him.
- If he wants a product and finds a better product elsewhere, he can simply copy the link of that URL, paste it here, and challenge the price of that product.
- Our take is that we can give a better price than this. Within less than 2 hours is our core ideology and you can see all his order items, track all his shipments, and everything.

This is the core concept of the functional requirements of this.


The non-functional requirements are:

- What should the system be able to do?
- The system should be highly available.
- The system should handle 1 million users without any problem.
- Ideally the fetch time should be less than 100 ms.

These are all the non-functional requirements. Now I tell you how the functionalities and the core concept of this system work. An organization, DealBerg, will deal with multiple employees of multiple organizations. In one organization there will be n number of users. The users can be employees as well as admins. The employees' role is only to view the products, see all the products, and challenge for a price, - Order a product, check if he is part of any catalogs, and order that product.
- With specific edge cases: what if one employee is active in two different or three different catalogs? There will be multiple products with multiple discounts and multiple prices so that edge case should be solved. He can see two products with ideally different prices. How are we able to differentiate this?
- What if a guy is a part of two different teams?
- One more thing we have to integrate is that team functionality, where the people can be from any team, like tech team, operations, finance, or others. It will be easy for the admin to add them to a specific catalog team-wise. Do we need particular team tables for this? This is the core concept.
- For the bring-your-own-device: pay full price. Later the company reimburses that amount to the employee.
- After they place an order, currently the payment is not integrated. Email should be delivered. Email should go as an order confirmation. Email should be an invoice or bill.
- The order status tracking (order placed, order shipped, delivered) is already built in another system. We'll make sure to use the same thing.
- Every employee's purchase history, items, and cashbacks should be known to the organization. There should be a log, a transaction history, and everything. How much they have spent, how much they have given as cashback, and everything should be known to both the organization and the DealBerg person.

These are all the current requirements and everything. 